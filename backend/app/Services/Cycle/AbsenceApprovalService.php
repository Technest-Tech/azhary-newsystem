<?php

namespace App\Services\Cycle;

use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\Notification;
use App\Models\Student;
use App\Services\NotificationService;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class AbsenceApprovalService
{
    public function __construct(
        private readonly CourseRecalculationService $recalculator,
        private readonly CourseSplitService $splitter,
        private readonly PackageCycleService $cycles,
        private readonly NotificationService $notifications,
    ) {
    }

    /**
     * Admin manually approves a pending absence.
     */
    public function approve(Notification $notification, ?array $actor = null): Course
    {
        return DB::transaction(function () use ($notification, $actor) {
            if ($notification->type !== Notification::TYPE_ABSENCE_APPROVAL) {
                throw new RuntimeException("Notification {$notification->id} is not an absence_approval");
            }

            $course = Course::query()->findOrFail($notification->course_id);
            $this->approveCourse($course, $actor, autoApproved: false);

            $notification->is_approved = true;
            $notification->is_read = true;
            $notification->save();

            return $course->fresh();
        });
    }

    /**
     * Admin manually rejects a pending absence.
     */
    public function reject(Notification $notification, ?array $actor = null, ?string $reason = null): Course
    {
        return DB::transaction(function () use ($notification, $actor, $reason) {
            if ($notification->type !== Notification::TYPE_ABSENCE_APPROVAL) {
                throw new RuntimeException("Notification {$notification->id} is not an absence_approval");
            }

            $course = Course::query()->findOrFail($notification->course_id);
            $before = $course->only(['admin_status', 'name', 'n_value_minutes']);

            $course->admin_status = Course::ADMIN_STATUS_REJECTED;
            $course->name = Course::PENDING_LESSON_NAME;
            $course->n_value_minutes = 0;
            $course->n_value = 0;
            $course->save();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $course->payment_cycle_id,
                'actor_type' => $actor['type'] ?? null,
                'actor_id' => $actor['id'] ?? null,
                'action' => CourseAuditLog::ACTION_REJECTED,
                'before' => $before,
                'after' => $course->fresh()->only(['admin_status', 'name', 'n_value_minutes']),
                'reason' => $reason,
            ]);

            if ($course->payment_cycle_id) {
                $this->recalculator->recalculate($course->paymentCycle);
            }

            $notification->is_approved = false;
            $notification->is_read = true;
            $notification->save();

            return $course->fresh();
        });
    }

    /**
     * Auto-approve every pending absence for the student. Called after a
     * Present/Free course is added — old-system behavior preserved, but each
     * approval is logged + emits an auto_approval notification so admins keep
     * an audit trail and can revert via revertApproval().
     */
    public function autoApproveOnPresent(Student $student, Course $triggeringCourse, ?array $actor = null): array
    {
        return DB::transaction(function () use ($student, $triggeringCourse, $actor) {
            $pending = Course::query()
                ->where('student_id', $student->id)
                ->where('admin_status', Course::ADMIN_STATUS_PENDING)
                ->where('status', Course::STATUS_ABSENT)
                ->where('id', '!=', $triggeringCourse->id)
                ->orderBy('course_date')
                ->orderBy('class_time')
                ->get();

            $approved = [];
            foreach ($pending as $course) {
                $this->approveCourse($course, $actor, autoApproved: true);
                $this->notifications->autoApproval($course->fresh(), $triggeringCourse);

                // Mark any matching pending absence_approval notification.
                Notification::query()
                    ->where('course_id', $course->id)
                    ->where('type', Notification::TYPE_ABSENCE_APPROVAL)
                    ->whereNull('is_approved')
                    ->update([
                        'is_approved' => true,
                        'is_read' => true,
                    ]);

                $approved[] = $course->fresh();
            }

            return $approved;
        });
    }

    /**
     * Manual revert of a previously approved (or auto-approved) absence.
     * Returns the course to rejected state and recomputes the cycle.
     */
    public function revertApproval(Course $course, ?array $actor = null, ?string $reason = null): Course
    {
        return DB::transaction(function () use ($course, $actor, $reason) {
            $course = Course::query()->findOrFail($course->id);
            $before = $course->only(['admin_status', 'name', 'n_value_minutes']);

            $course->admin_status = Course::ADMIN_STATUS_REJECTED;
            $course->name = Course::PENDING_LESSON_NAME;
            $course->n_value_minutes = 0;
            $course->n_value = 0;
            $course->save();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $course->payment_cycle_id,
                'actor_type' => $actor['type'] ?? null,
                'actor_id' => $actor['id'] ?? null,
                'action' => CourseAuditLog::ACTION_REVERTED_APPROVAL,
                'before' => $before,
                'after' => $course->fresh()->only(['admin_status', 'name', 'n_value_minutes']),
                'reason' => $reason,
            ]);

            if ($course->payment_cycle_id) {
                $this->recalculator->recalculate($course->paymentCycle);
            }

            return $course->fresh();
        });
    }

    /**
     * Shared core: flip the course to approved, run a split if it overflows,
     * recompute the cycle, and possibly mark the cycle awaiting payment.
     */
    private function approveCourse(Course $course, ?array $actor, bool $autoApproved): void
    {
        $cycle = $this->cycles->currentActiveCycle($course->student);

        if (! $cycle) {
            $cycle = $this->cycles->openInitialCycle($course->student);
        }

        $before = $course->only(['admin_status', 'payment_cycle_id', 'name']);
        $course->payment_cycle_id = $cycle->id;
        $course->admin_status = Course::ADMIN_STATUS_APPROVED;
        $course->save();

        CourseAuditLog::create([
            'course_id' => $course->id,
            'payment_cycle_id' => $cycle->id,
            'actor_type' => $actor['type'] ?? null,
            'actor_id' => $actor['id'] ?? null,
            'action' => $autoApproved ? CourseAuditLog::ACTION_AUTO_APPROVED : CourseAuditLog::ACTION_APPROVED,
            'before' => $before,
            'after' => $course->fresh()->only(['admin_status', 'payment_cycle_id', 'name']),
            'reason' => null,
        ]);

        // The split service handles recalculation, awaiting transition, and
        // opening the next active cycle when the package fills up.
        $this->splitter->splitIfNeeded($course, reason: $autoApproved ? 'auto-approved absence' : 'admin-approved absence', actor: $actor);
    }
}
