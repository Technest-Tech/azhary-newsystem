<?php

namespace App\Services\Cycle;

use App\Models\Course;
use App\Models\PaymentCycle;
use App\Support\Duration;
use Illuminate\Support\Facades\DB;

/**
 * Owns n_value sequencing inside a single PaymentCycle.
 *
 * Every state change that could affect ordering (course inserted, deleted,
 * dates shifted, manual override) routes here. The service is idempotent:
 * running it twice on the same cycle produces the same rows.
 *
 * Math is integer-minute internally. Decimal n_value / total_hours_consumed
 * are derived for display.
 *
 * Manual anchors (is_manual_n_value=true) are respected: courses chronologically
 * after an anchor recompute relative to the anchor, not from the start of the
 * cycle.
 */
class CourseRecalculationService
{
    /**
     * Recompute n_value, lesson name, and total_hours for every approved course
     * in the given cycle. Updates the cycle's cached aggregate columns.
     *
     * Uses a row-level lock on the cycle to prevent concurrent recalculations
     * for the same student colliding.
     */
    public function recalculate(PaymentCycle $cycle): PaymentCycle
    {
        return DB::transaction(function () use ($cycle) {
            $cycle = PaymentCycle::query()
                ->lockForUpdate()
                ->findOrFail($cycle->id);

            // Only active cycles get re-sequenced. Awaiting/partial/overdue
            // cycles hold parked overflow placeholders that must keep
            // name='0', n_value=0 until promotion. Paid/cancelled cycles are
            // historical and must preserve their snapshotted values.
            if ($cycle->status !== PaymentCycle::STATUS_ACTIVE) {
                return $cycle;
            }

            $courses = Course::query()
                ->where('payment_cycle_id', $cycle->id)
                ->orderBy('course_date')
                ->orderBy('class_time')
                ->orderBy('id')
                ->get();

            $cumulativeMinutes = 0;
            $lessonNumber = 0;
            $totalIncome = 0.0;

            foreach ($courses as $course) {
                if (! $course->consumesPackage()) {
                    // Pending, rejected, free, or overflow placeholder rows
                    // do not advance the package counter, but we still recompute
                    // the derived columns so display stays consistent.
                    $course->n_value_minutes = $cumulativeMinutes;
                    $course->n_value = Duration::toDecimalHours($cumulativeMinutes);
                    $course->total_hours = Duration::toDecimalHours((int) $course->duration_total_minutes);
                    $course->save();

                    if ($course->status === Course::STATUS_FREE) {
                        $totalIncome += 0.0;
                    }

                    continue;
                }

                if ($course->is_manual_n_value) {
                    // Anchor: trust the stored n_value_minutes, recompute downstream
                    // relative to it.
                    $cumulativeMinutes = (int) $course->n_value_minutes;
                } else {
                    $cumulativeMinutes += (int) $course->duration_total_minutes;
                    $course->n_value_minutes = $cumulativeMinutes;
                    $course->n_value = Duration::toDecimalHours($cumulativeMinutes);
                }

                $lessonNumber++;
                $course->name = (string) $lessonNumber;
                $course->total_hours = Duration::toDecimalHours((int) $course->duration_total_minutes);
                $course->save();

                $totalIncome += (float) $course->income;
            }

            $cycle->total_minutes_consumed = $cumulativeMinutes;
            $cycle->total_hours_consumed = Duration::toDecimalHours($cumulativeMinutes);
            $cycle->total_income = $totalIncome;
            $cycle->save();

            return $cycle;
        });
    }

    /**
     * How many minutes remain in the cycle's package limit, given the current
     * total_minutes_consumed cache. Caller is responsible for ensuring the cache
     * is fresh (typically by calling recalculate() before this).
     */
    public function remainingMinutes(PaymentCycle $cycle): int
    {
        return max(0, ((int) $cycle->package_limit_minutes) - ((int) $cycle->total_minutes_consumed));
    }
}
