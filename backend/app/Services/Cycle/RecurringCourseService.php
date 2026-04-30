<?php

namespace App\Services\Cycle;

use App\Models\Course;
use App\Models\RecurringCourse;
use App\Models\WaitingList;
use App\Support\Duration;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Expands a RecurringCourse template into concrete Course rows on its schedule.
 *
 * Idempotent: a row is only created when no existing course or waiting_list
 * entry exists for the same (student_id, teacher_id, course_date, class_time).
 *
 * Per-instance routing:
 *   - If the active payment cycle still has remaining capacity for this
 *     instance's duration: route through CourseSubmissionService so the cycle
 *     pipeline (split, awaiting transition, etc) handles it normally.
 *   - If the active cycle is full: write the instance to waiting_list. Those
 *     rows are migrated into the next active cycle when payment is activated
 *     for the awaiting cycle.
 *
 * Why two paths instead of always routing through submission: when generating
 * many weeks of recurrences in one shot we want stable behavior even if every
 * future instance would otherwise overflow. Sending those into the cycle
 * pipeline would chain-open many cycles. The waiting_list bucket keeps them
 * unsequenced until the student actually pays.
 */
class RecurringCourseService
{
    public function __construct(
        private readonly CourseSubmissionService $submissions,
        private readonly PackageCycleService $cycles,
    ) {
    }

    /**
     * Generate concrete instances for the recurring course. Returns:
     *   ['created_courses' => [...], 'created_waiting_list' => [...], 'skipped_existing' => N]
     *
     * If $dryRun is true, no rows are persisted; the return value describes
     * what would be created.
     */
    public function generate(RecurringCourse $template, bool $dryRun = false, ?array $actor = null): array
    {
        if (! $template->is_active) {
            throw new RuntimeException("Recurring course #{$template->id} is not active");
        }

        $dates = $this->expandSchedule($template);

        $createdCourses = [];
        $createdWaiting = [];
        $skipped = 0;

        $totalMinutes = Duration::toMinutes((int) $template->duration_hours, (int) $template->duration_minutes);

        foreach ($dates as $date) {
            $dateString = $date->toDateString();

            if ($this->instanceAlreadyExists($template, $dateString)) {
                $skipped++;
                continue;
            }

            if ($dryRun) {
                $createdCourses[] = ['date' => $dateString, 'class_time' => $template->class_time];
                continue;
            }

            $student = $template->student;
            if (! $student) {
                continue;
            }

            $cycle = $this->cycles->currentActiveCycle($student)
                ?? $this->cycles->openInitialCycle($student);
            $cycle->refresh();
            $remaining = max(0, $cycle->package_limit_minutes - $cycle->total_minutes_consumed);
            $awaitingExists = $this->cycles->awaitingPaymentCycle($student) !== null;

            // Only route through the cycle pipeline when (a) the instance fits
            // strictly inside the current active cycle and (b) the student
            // doesn't already have an unpaid cycle. Otherwise park in
            // waiting_list — promotion happens at payment-activation time and
            // we avoid chain-opening dozens of cycles for a far-future
            // recurrence.
            $fitsInCycle = ! $awaitingExists && $totalMinutes < $remaining;
            $fitsExactly = ! $awaitingExists && $totalMinutes === $remaining;

            if ($fitsInCycle || $fitsExactly) {
                $course = $this->submissions->submit($student, [
                    'teacher_id' => $template->teacher_id,
                    'course_date' => $dateString,
                    'class_time' => $template->class_time,
                    'duration_hours' => (int) $template->duration_hours,
                    'duration_minutes' => (int) $template->duration_minutes,
                    'course_type' => $template->course_type,
                    'status' => Course::STATUS_PRESENT,
                    'is_recurring' => true,
                    'recurring_course_id' => $template->id,
                ], $actor);

                $createdCourses[] = $course->only(['id', 'course_date', 'class_time']);
                continue;
            }

            // Park the instance in the waiting list — promotion happens at
            // payment activation time.
            $entry = WaitingList::create([
                'teacher_id' => $template->teacher_id,
                'student_id' => $template->student_id,
                'student_name' => $template->student_name ?? $student->name,
                'course_date' => $dateString,
                'class_time' => $template->class_time,
                'course_type' => $template->course_type,
                'duration_hours' => (int) $template->duration_hours,
                'duration_minutes' => (int) $template->duration_minutes,
                'duration_total_minutes' => $totalMinutes,
                'total_hours' => Duration::toDecimalHours($totalMinutes),
                'is_recurring' => true,
                'recurring_course_id' => $template->id,
            ]);
            $createdWaiting[] = $entry->only(['id', 'course_date', 'class_time']);
        }

        return [
            'created_courses' => $createdCourses,
            'created_waiting_list' => $createdWaiting,
            'skipped_existing' => $skipped,
        ];
    }

    /**
     * Compute the dates this recurrence should produce, based on its
     * recurrence_type/value, day_of_week, and start/end dates.
     */
    private function expandSchedule(RecurringCourse $template): array
    {
        $start = CarbonImmutable::parse($template->start_date);
        $end = $template->end_date ? CarbonImmutable::parse($template->end_date) : null;

        $dayName = strtolower((string) $template->day_of_week);
        $first = $start;
        if (strtolower($first->englishDayOfWeek) !== $dayName) {
            $first = $first->next($dayName);
        }

        $maxIterations = match ($template->recurrence_type) {
            'weeks_count' => max(1, (int) ($template->recurrence_value ?? 0)),
            'months_count' => max(1, (int) ($template->recurrence_value ?? 0)) * 4,
            'endless', 'weekly' => 52,
            default => 1,
        };

        $hardEnd = $end ?? $start->addYear();

        $dates = [];
        $cursor = $first;
        for ($i = 0; $i < $maxIterations; $i++) {
            if ($cursor->greaterThan($hardEnd)) {
                break;
            }
            $dates[] = $cursor;
            $cursor = $cursor->addWeek();
        }

        return $dates;
    }

    private function instanceAlreadyExists(RecurringCourse $template, string $date): bool
    {
        // class_time is stored as 'HH:MM:SS' but templates often carry 'HH:MM'.
        // Compare by the 5-char prefix to be format-agnostic.
        $prefix = substr((string) $template->class_time, 0, 5);

        $existsAsCourse = Course::query()
            ->where('student_id', $template->student_id)
            ->where('teacher_id', $template->teacher_id)
            ->whereDate('course_date', $date)
            ->where('class_time', 'like', $prefix . '%')
            ->exists();

        if ($existsAsCourse) {
            return true;
        }

        return WaitingList::query()
            ->where('student_id', $template->student_id)
            ->where('teacher_id', $template->teacher_id)
            ->whereDate('course_date', $date)
            ->where('class_time', 'like', $prefix . '%')
            ->exists();
    }
}
