<?php

namespace App\Services\Cycle;

use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\PaymentCycle;
use App\Models\PaymentCyclePayment;
use App\Models\Student;
use App\Models\WaitingList;
use App\Services\NotificationService;
use App\Support\Duration;
use Illuminate\Support\Facades\DB;
use RuntimeException;

// CourseSplitService is injected via the constructor and kept for API symmetry,
// even though the simplified activatePayment no longer needs it directly.

class PackageCycleService
{
    public function __construct(
        private readonly CourseRecalculationService $recalculator,
        private readonly CourseSplitService $splitter,
        private readonly NotificationService $notifications,
    ) {
    }

    /**
     * Open the student's first cycle. Idempotent: if an active cycle already
     * exists, returns it.
     */
    public function openInitialCycle(Student $student): PaymentCycle
    {
        return DB::transaction(function () use ($student) {
            $existing = PaymentCycle::query()
                ->where('student_id', $student->id)
                ->where('status', PaymentCycle::STATUS_ACTIVE)
                ->lockForUpdate()
                ->first();

            if ($existing) {
                return $existing;
            }

            return PaymentCycle::create([
                'student_id' => $student->id,
                'round_number' => 1,
                'package_limit_hours' => $student->package_number,
                'package_limit_minutes' => ((int) $student->package_number) * 60,
                'package_rate_amount' => $student->package_rate,
                'status' => PaymentCycle::STATUS_ACTIVE,
                'opened_at' => now(),
            ]);
        });
    }

    public function currentActiveCycle(Student $student): ?PaymentCycle
    {
        return PaymentCycle::query()
            ->where('student_id', $student->id)
            ->where('status', PaymentCycle::STATUS_ACTIVE)
            ->first();
    }

    public function awaitingPaymentCycle(Student $student): ?PaymentCycle
    {
        return PaymentCycle::query()
            ->where('student_id', $student->id)
            ->whereIn('status', [
                PaymentCycle::STATUS_AWAITING_PAYMENT,
                PaymentCycle::STATUS_PARTIAL,
                PaymentCycle::STATUS_OVERDUE,
            ])
            ->first();
    }

    /**
     * Mark a cycle as awaiting payment AND open the next active cycle for
     * future submissions. Returns the newly opened active cycle so callers
     * can route subsequent rows (e.g. overflow placeholders) into it.
     *
     * Idempotent: if the cycle is already not-active, returns the student's
     * current active cycle (or opens one if missing).
     */
    public function markAwaitingPayment(PaymentCycle $cycle): PaymentCycle
    {
        return DB::transaction(function () use ($cycle) {
            $cycle = PaymentCycle::query()->lockForUpdate()->findOrFail($cycle->id);

            if ($cycle->status !== PaymentCycle::STATUS_ACTIVE) {
                $existingActive = PaymentCycle::query()
                    ->where('student_id', $cycle->student_id)
                    ->where('status', PaymentCycle::STATUS_ACTIVE)
                    ->lockForUpdate()
                    ->first();
                if ($existingActive) {
                    return $existingActive;
                }
                return $this->openNextActiveCycle($cycle);
            }

            $cycle->status = PaymentCycle::STATUS_AWAITING_PAYMENT;
            $cycle->completed_at = now();
            $cycle->save();

            $this->notifications->packageCompletion($cycle);

            return $this->openNextActiveCycle($cycle);
        });
    }

    /**
     * Internal: open the next active cycle after a cycle just transitioned
     * into awaiting/paid state. Reuses the previous cycle's package terms
     * (admin can override per-cycle later via the package-limit endpoint).
     */
    private function openNextActiveCycle(PaymentCycle $previous): PaymentCycle
    {
        $maxRound = (int) PaymentCycle::query()
            ->where('student_id', $previous->student_id)
            ->withTrashed()
            ->max('round_number');

        return PaymentCycle::create([
            'student_id' => $previous->student_id,
            'round_number' => $maxRound + 1,
            'package_limit_hours' => $previous->package_limit_hours,
            'package_limit_minutes' => $previous->package_limit_minutes,
            'package_rate_amount' => $previous->package_rate_amount,
            'status' => PaymentCycle::STATUS_ACTIVE,
            'opened_at' => now(),
        ]);
    }

    /**
     * Activate payment against a cycle in awaiting/partial/overdue state.
     *
     * In the new model the splitter has already opened the next active cycle
     * at the moment of overflow, so activation is just: record the money,
     * flip status, migrate any waiting_list rows for the student into the
     * active cycle, and recalculate. The active cycle returned is the same
     * cycle that was previously already accepting submissions.
     *
     * If $amount is below package_rate_amount the cycle stays PARTIAL and
     * the active cycle is left untouched.
     */
    public function activatePayment(
        PaymentCycle $awaitingCycle,
        ?float $amount = null,
        ?string $method = null,
        ?string $reference = null,
        ?int $recordedByAdminId = null,
        ?string $note = null,
        ?array $actor = null,
        ?string $reason = null,
    ): PaymentCycle {
        return DB::transaction(function () use ($awaitingCycle, $amount, $method, $reference, $recordedByAdminId, $note, $actor, $reason) {
            $cycle = PaymentCycle::query()->lockForUpdate()->findOrFail($awaitingCycle->id);

            if (! in_array($cycle->status, [
                PaymentCycle::STATUS_AWAITING_PAYMENT,
                PaymentCycle::STATUS_PARTIAL,
                PaymentCycle::STATUS_OVERDUE,
            ], true)) {
                throw new RuntimeException("Cycle {$cycle->id} is not in a payable state (status={$cycle->status})");
            }

            $paymentAmount = $amount ?? (float) $cycle->package_rate_amount;

            if ($paymentAmount > 0) {
                PaymentCyclePayment::create([
                    'payment_cycle_id' => $cycle->id,
                    'amount' => $paymentAmount,
                    'method' => $method,
                    'reference' => $reference,
                    'received_at' => now(),
                    'recorded_by_admin_id' => $recordedByAdminId,
                    'note' => $note,
                ]);

                $cycle->amount_paid = (float) $cycle->amount_paid + $paymentAmount;
            }

            $threshold = (float) $cycle->package_rate_amount;
            $fullyPaid = $threshold <= 0 || (float) $cycle->amount_paid >= $threshold;

            if (! $fullyPaid) {
                $cycle->status = PaymentCycle::STATUS_PARTIAL;
                $cycle->save();

                return $cycle;
            }

            $cycle->status = PaymentCycle::STATUS_PAID;
            $cycle->paid_at = now();
            $cycle->save();

            $student = Student::query()->findOrFail($cycle->student_id);
            $active = $this->ensureActiveCycle($student, $cycle);

            $this->migrateWaitingList($student, $active, $actor, $reason);
            $this->recalculator->recalculate($active);

            $this->notifications->cycleActivated($cycle, $active);

            return $active;
        });
    }

    /**
     * Force a cycle to paid regardless of what's been paid against it. Records
     * the supplied payment as a ledger row and writes a force_payment_activated
     * audit entry. Used by the admin "off-cycle payment received" path.
     */
    public function forcePay(
        PaymentCycle $cycle,
        float $amount,
        ?string $method = null,
        ?string $reference = null,
        ?int $recordedByAdminId = null,
        ?string $note = null,
        ?array $actor = null,
        ?string $reason = null,
    ): PaymentCycle {
        return DB::transaction(function () use ($cycle, $amount, $method, $reference, $recordedByAdminId, $note, $actor, $reason) {
            $cycle = PaymentCycle::query()->lockForUpdate()->findOrFail($cycle->id);

            if ($cycle->status === PaymentCycle::STATUS_CANCELLED) {
                throw new RuntimeException("Cannot force-pay a cancelled cycle (#{$cycle->id})");
            }

            if ($amount > 0) {
                PaymentCyclePayment::create([
                    'payment_cycle_id' => $cycle->id,
                    'amount' => $amount,
                    'method' => $method,
                    'reference' => $reference,
                    'received_at' => now(),
                    'recorded_by_admin_id' => $recordedByAdminId,
                    'note' => $note,
                ]);
            }

            $before = $cycle->only(['status', 'amount_paid', 'paid_at']);
            $cycle->amount_paid = (float) $cycle->payments()->sum('amount');
            $cycle->status = PaymentCycle::STATUS_PAID;
            $cycle->paid_at = now();
            $cycle->save();

            CourseAuditLog::create([
                'course_id' => null,
                'payment_cycle_id' => $cycle->id,
                'actor_type' => $actor['type'] ?? null,
                'actor_id' => $actor['id'] ?? null,
                'action' => CourseAuditLog::ACTION_FORCE_PAYMENT_ACTIVATED,
                'before' => $before,
                'after' => $cycle->fresh()->only(['status', 'amount_paid', 'paid_at']),
                'reason' => $reason,
            ]);

            // Make sure the student has an active cycle going forward.
            $student = Student::query()->findOrFail($cycle->student_id);
            $this->ensureActiveCycle($student, $cycle);

            return $cycle->fresh();
        });
    }

    /**
     * Reverse a payment activation. Flips the cycle status from paid back to
     * awaiting (or partial if any payments remain on the ledger), removes the
     * most recent payment ledger row (so the activation itself is undone), and
     * re-emits a package_completion notification. Other cycles are left alone.
     */
    public function rollbackActivation(PaymentCycle $paidCycle, ?array $actor = null, ?string $reason = null): PaymentCycle
    {
        return DB::transaction(function () use ($paidCycle, $actor, $reason) {
            $paidCycle = PaymentCycle::query()->lockForUpdate()->findOrFail($paidCycle->id);

            if ($paidCycle->status !== PaymentCycle::STATUS_PAID) {
                throw new RuntimeException("Can only rollback a paid cycle (cycle {$paidCycle->id} status={$paidCycle->status})");
            }

            $latestPayment = $paidCycle->payments()->orderByDesc('received_at')->first();
            if ($latestPayment) {
                $latestPayment->delete();
            }

            $paidCycle->amount_paid = (float) $paidCycle->payments()->sum('amount');
            $paidCycle->paid_at = null;
            $paidCycle->status = $paidCycle->amount_paid > 0
                ? PaymentCycle::STATUS_PARTIAL
                : PaymentCycle::STATUS_AWAITING_PAYMENT;
            $paidCycle->save();

            CourseAuditLog::create([
                'course_id' => null,
                'payment_cycle_id' => $paidCycle->id,
                'actor_type' => $actor['type'] ?? null,
                'actor_id' => $actor['id'] ?? null,
                'action' => CourseAuditLog::ACTION_PAYMENT_ROLLBACK,
                'before' => ['status' => PaymentCycle::STATUS_PAID, 'amount_paid' => (float) $paidCycle->amount_paid + ($latestPayment->amount ?? 0)],
                'after' => $paidCycle->fresh()->only(['status', 'amount_paid', 'paid_at']),
                'reason' => $reason,
            ]);

            return $paidCycle->fresh();
        });
    }

    private function ensureActiveCycle(Student $student, PaymentCycle $previous): PaymentCycle
    {
        $existing = PaymentCycle::query()
            ->where('student_id', $student->id)
            ->where('status', PaymentCycle::STATUS_ACTIVE)
            ->lockForUpdate()
            ->first();

        if ($existing) {
            return $existing;
        }

        $maxRound = (int) PaymentCycle::query()
            ->where('student_id', $student->id)
            ->withTrashed()
            ->max('round_number');

        return PaymentCycle::create([
            'student_id' => $student->id,
            'round_number' => $maxRound + 1,
            'package_limit_hours' => $previous->package_limit_hours,
            'package_limit_minutes' => $previous->package_limit_minutes,
            'package_rate_amount' => $previous->package_rate_amount,
            'status' => PaymentCycle::STATUS_ACTIVE,
            'opened_at' => now(),
        ]);
    }

    private function migrateWaitingList(Student $student, PaymentCycle $newCycle, ?array $actor, ?string $reason): void
    {
        $entries = WaitingList::query()
            ->where('student_id', $student->id)
            ->orderBy('course_date')
            ->orderBy('class_time')
            ->orderBy('id')
            ->get();

        foreach ($entries as $entry) {
            $teacher = $entry->teacher;
            $hourlyRate = $teacher ? (float) $teacher->hourly_rate : 0.0;
            $totalMinutes = (int) $entry->duration_total_minutes;

            $course = Course::create([
                'teacher_id' => $entry->teacher_id,
                'student_id' => $entry->student_id,
                'payment_cycle_id' => $newCycle->id,
                'student_name' => $entry->student_name,
                'class_time' => $entry->class_time,
                'course_type' => $entry->course_type,
                'course_date' => $entry->course_date,
                'duration_hours' => $entry->duration_hours,
                'duration_minutes' => $entry->duration_minutes,
                'duration_total_minutes' => $totalMinutes,
                'total_hours' => Duration::toDecimalHours($totalMinutes),
                'income' => Duration::income($totalMinutes, $hourlyRate),
                'status' => Course::STATUS_PRESENT,
                'admin_status' => Course::ADMIN_STATUS_APPROVED,
                'name' => Course::PENDING_LESSON_NAME,
                'n_value' => 0,
                'n_value_minutes' => 0,
                'is_recurring' => $entry->is_recurring,
                'recurring_course_id' => $entry->recurring_course_id,
            ]);

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $newCycle->id,
                'actor_type' => $actor['type'] ?? null,
                'actor_id' => $actor['id'] ?? null,
                'action' => CourseAuditLog::ACTION_CYCLE_PROMOTED,
                'before' => ['waiting_list_id' => $entry->id],
                'after' => $course->fresh()->toArray(),
                'reason' => $reason,
            ]);

            $entry->delete();
        }
    }
}
