<?php

namespace App\Services\Cycle;

use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\PaymentCycle;
use App\Services\NotificationService;
use App\Support\Duration;
use Illuminate\Support\Facades\DB;

/**
 * Splits a course at a package boundary.
 *
 * Called when a candidate course's duration would push the active cycle past
 * its package_limit_minutes. The course is split in two:
 *   - completing part: stays in the current cycle, fills exactly the remaining
 *     minutes, lands at n_value = package_limit
 *   - overflow part: moves to the student's awaiting_payment cycle (creating it
 *     if needed), with name='0', n_value=0
 *
 * Both rows snapshot the teacher's hourly_rate at the moment of the split, so
 * a later rate change cannot retroactively rewrite history.
 */
class CourseSplitService
{
    public function __construct(
        private readonly CourseRecalculationService $recalculator,
        private readonly NotificationService $notifications,
    ) {
    }

    /**
     * Split the given course against the remaining capacity of its current cycle.
     *
     * Returns ['completing' => Course, 'overflow' => Course]. If the course fits
     * entirely in the current cycle (no split needed), returns ['completing' => $course, 'overflow' => null].
     *
     * Caller must have already assigned $course->payment_cycle_id and saved the row.
     */
    public function splitIfNeeded(Course $course, ?string $reason = null, ?array $actor = null): array
    {
        return DB::transaction(function () use ($course, $reason, $actor) {
            /** @var PaymentCycle $cycle */
            $cycle = PaymentCycle::query()
                ->lockForUpdate()
                ->findOrFail($course->payment_cycle_id);

            $duration = (int) $course->duration_total_minutes;
            $alreadyConsumed = $this->consumedExcluding($cycle, $course);
            $remaining = max(0, $cycle->package_limit_minutes - $alreadyConsumed);

            if ($duration <= $remaining) {
                $this->recalculator->recalculate($cycle);
                $cycle->refresh();

                if ($cycle->total_minutes_consumed >= $cycle->package_limit_minutes) {
                    $this->closeAndOpenNext($cycle);
                }

                return ['completing' => $course->fresh(), 'overflow' => null];
            }

            $hourlyRate = (float) $course->teacher->hourly_rate;

            // Case A: cycle already at or past the limit — entire course
            // becomes overflow and goes to the next active cycle.
            if ($remaining <= 0) {
                $nextActive = $this->closeAndOpenNext($cycle);

                $before = $course->only(['payment_cycle_id', 'name', 'n_value_minutes', 'admin_status']);
                $course->payment_cycle_id = $nextActive->id;
                $course->name = Course::PENDING_LESSON_NAME;
                $course->n_value_minutes = 0;
                $course->n_value = 0;
                $course->save();

                $this->logAudit($course, $nextActive, CourseAuditLog::ACTION_SPLIT_OVERFLOW, $before, $course->fresh()->toArray(), $reason, $actor);

                $this->recalculator->recalculate($nextActive);

                return ['completing' => null, 'overflow' => $course->fresh()];
            }

            // Case B: split the course at the boundary.
            $completingMinutes = $remaining;
            $overflowMinutes = $duration - $remaining;
            $completingHM = Duration::fromMinutes($completingMinutes);
            $overflowHM = Duration::fromMinutes($overflowMinutes);

            $overflowAttrs = $course->only([
                'teacher_id',
                'student_id',
                'student_name',
                'class_time',
                'course_type',
                'course_date',
                'status',
                'homework',
                'evaluation_id',
                'content',
                'notes',
                'souvenir_image',
                'is_recurring',
                'recurring_course_id',
            ]);

            $beforeCompleting = $course->getOriginal();

            $course->duration_hours = $completingHM['hours'];
            $course->duration_minutes = $completingHM['minutes'];
            $course->duration_total_minutes = $completingMinutes;
            $course->total_hours = Duration::toDecimalHours($completingMinutes);
            $course->income = Duration::income($completingMinutes, $hourlyRate);
            $course->admin_status = Course::ADMIN_STATUS_APPROVED;
            $course->save();

            $this->logAudit($course, $cycle, CourseAuditLog::ACTION_SPLIT_COMPLETED, $beforeCompleting, $course->fresh()->toArray(), $reason, $actor);

            // Recalculate first so the cycle's totals reflect the completing
            // part before we close it and open the next one.
            $this->recalculator->recalculate($cycle);
            $nextActive = $this->closeAndOpenNext($cycle);

            $overflow = Course::create(array_merge($overflowAttrs, [
                'payment_cycle_id' => $nextActive->id,
                'name' => Course::PENDING_LESSON_NAME,
                'n_value' => 0,
                'n_value_minutes' => 0,
                'is_manual_n_value' => false,
                'duration_hours' => $overflowHM['hours'],
                'duration_minutes' => $overflowHM['minutes'],
                'duration_total_minutes' => $overflowMinutes,
                'total_hours' => Duration::toDecimalHours($overflowMinutes),
                'income' => Duration::income($overflowMinutes, $hourlyRate),
                'admin_status' => Course::ADMIN_STATUS_APPROVED,
            ]));

            $this->logAudit($overflow, $nextActive, CourseAuditLog::ACTION_SPLIT_OVERFLOW, null, $overflow->fresh()->toArray(), $reason, $actor);

            $this->recalculator->recalculate($nextActive);

            return ['completing' => $course->fresh(), 'overflow' => $overflow->fresh()];
        });
    }

    /**
     * Sum of duration_total_minutes for every approved non-free course already
     * in the cycle, excluding the candidate row. Used to compute remaining
     * capacity during a split decision (the candidate row may already be
     * persisted with an out-of-date n_value).
     */
    private function consumedExcluding(PaymentCycle $cycle, Course $exclude): int
    {
        return (int) Course::query()
            ->where('payment_cycle_id', $cycle->id)
            ->where('id', '!=', $exclude->id)
            ->where('admin_status', Course::ADMIN_STATUS_APPROVED)
            ->where('status', '!=', Course::STATUS_FREE)
            ->sum('duration_total_minutes');
    }

    /**
     * Mark the given active cycle as awaiting payment, fire the package
     * completion notification, and open the next active cycle (round N+1)
     * with the same package terms. Returns the new active cycle.
     */
    private function closeAndOpenNext(PaymentCycle $cycle): PaymentCycle
    {
        $cycle = PaymentCycle::query()->lockForUpdate()->findOrFail($cycle->id);

        if ($cycle->status === PaymentCycle::STATUS_ACTIVE) {
            $cycle->status = PaymentCycle::STATUS_AWAITING_PAYMENT;
            $cycle->completed_at = now();
            $cycle->save();
            $this->notifications->packageCompletion($cycle);
        }

        $existingActive = PaymentCycle::query()
            ->where('student_id', $cycle->student_id)
            ->where('status', PaymentCycle::STATUS_ACTIVE)
            ->lockForUpdate()
            ->first();

        if ($existingActive) {
            return $existingActive;
        }

        $maxRound = (int) PaymentCycle::query()
            ->where('student_id', $cycle->student_id)
            ->withTrashed()
            ->max('round_number');

        return PaymentCycle::create([
            'student_id' => $cycle->student_id,
            'round_number' => $maxRound + 1,
            'package_limit_hours' => $cycle->package_limit_hours,
            'package_limit_minutes' => $cycle->package_limit_minutes,
            'package_rate_amount' => $cycle->package_rate_amount,
            'status' => PaymentCycle::STATUS_ACTIVE,
            'opened_at' => now(),
        ]);
    }

    private function logAudit(
        Course $course,
        PaymentCycle $cycle,
        string $action,
        $before,
        $after,
        ?string $reason,
        ?array $actor,
    ): void {
        CourseAuditLog::create([
            'course_id' => $course->id,
            'payment_cycle_id' => $cycle->id,
            'actor_type' => $actor['type'] ?? null,
            'actor_id' => $actor['id'] ?? null,
            'action' => $action,
            'before' => $before,
            'after' => $after,
            'reason' => $reason,
        ]);
    }
}
