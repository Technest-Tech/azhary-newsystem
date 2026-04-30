<?php

namespace App\Services\Cycle;

use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Models\Student;
use App\Services\NotificationService;
use App\Support\Duration;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Top-level entry point for "a course was submitted" — by a teacher, admin,
 * recurring generator, or migration. Handles:
 *   - opening the student's first cycle if needed
 *   - snapshotting student name, teacher rate, duration in minutes
 *   - branching on Present / Absent / Free / Late
 *   - calling the splitter when the cycle would overflow
 *   - emitting absence_approval notifications for pending absences
 *   - triggering auto-approval when a Present course unblocks pending absences
 *   - flipping the cycle to awaiting_payment when it fills exactly
 *
 * Returns the persisted Course (the "completing" half if the row was split).
 */
class CourseSubmissionService
{
    public function __construct(
        private readonly PackageCycleService $cycles,
        private readonly CourseRecalculationService $recalculator,
        private readonly CourseSplitService $splitter,
        private readonly AbsenceApprovalService $absences,
        private readonly NotificationService $notifications,
    ) {
    }

    public function submit(Student $student, array $data, ?array $actor = null): Course
    {
        return DB::transaction(function () use ($student, $data, $actor) {
            $cycle = $this->cycles->currentActiveCycle($student)
                ?? $this->cycles->openInitialCycle($student);

            $hours = (int) ($data['duration_hours'] ?? 0);
            $minutes = (int) ($data['duration_minutes'] ?? 0);
            $totalMinutes = Duration::toMinutes($hours, $minutes);

            $teacher = $student->teacher;
            if (isset($data['teacher_id'])) {
                $teacher = \App\Models\Teacher::query()->findOrFail($data['teacher_id']);
            }

            if (! $teacher) {
                throw new RuntimeException("Cannot submit a course without a teacher (student {$student->id})");
            }

            $hourlyRate = (float) ($student->teacher_rate ?? $teacher->hourly_rate);
            $status = $data['status'] ?? Course::STATUS_PRESENT;

            $isAbsent = $status === Course::STATUS_ABSENT;
            $isFree = $status === Course::STATUS_FREE;

            $income = $isFree ? 0.0 : Duration::income($totalMinutes, $hourlyRate);

            $adminStatus = $isAbsent
                ? Course::ADMIN_STATUS_PENDING
                : Course::ADMIN_STATUS_APPROVED;

            $name = $isAbsent ? Course::PENDING_LESSON_NAME : '0';

            $course = Course::create([
                'teacher_id' => $teacher->id,
                'student_id' => $student->id,
                'payment_cycle_id' => $cycle->id,
                'student_name' => $student->name,
                'class_time' => $data['class_time'] ?? null,
                'course_type' => $data['course_type'] ?? 'Quran',
                'course_date' => $data['course_date'] ?? now()->toDateString(),
                'duration_hours' => $hours,
                'duration_minutes' => $minutes,
                'duration_total_minutes' => $totalMinutes,
                'total_hours' => Duration::toDecimalHours($totalMinutes),
                'income' => $income,
                'status' => $status,
                'admin_status' => $adminStatus,
                'homework' => $data['homework'] ?? null,
                'evaluation_id' => $data['evaluation_id'] ?? null,
                'content' => $data['content'] ?? null,
                'notes' => $data['notes'] ?? null,
                'souvenir_image' => $data['souvenir_image'] ?? null,
                'is_recurring' => $data['is_recurring'] ?? false,
                'recurring_course_id' => $data['recurring_course_id'] ?? null,
                'name' => $name,
                'n_value' => 0,
                'n_value_minutes' => 0,
            ]);

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $cycle->id,
                'actor_type' => $actor['type'] ?? null,
                'actor_id' => $actor['id'] ?? null,
                'action' => CourseAuditLog::ACTION_CREATED,
                'before' => null,
                'after' => $course->toArray(),
            ]);

            if ($isAbsent) {
                // Pending absence — does not consume the package until approved.
                $this->notifications->absenceApproval($course);
                return $course->fresh();
            }

            // Present / Free / Late are auto-approved and immediately considered.
            // Free courses don't consume the package; they still get a sequenced
            // name.
            if ($isFree) {
                $this->recalculator->recalculate($cycle);
            } else {
                // The splitter both recalculates and (if the cycle now overflows)
                // marks it awaiting + opens the next active cycle.
                $this->splitter->splitIfNeeded($course, reason: 'submission overflow', actor: $actor);
            }

            // Auto-approve any pending absences this Present course unblocks.
            if (! $isAbsent && ! $isFree) {
                $this->absences->autoApproveOnPresent($student, $course->fresh(), $actor);
            }

            return $course->fresh();
        });
    }
}
