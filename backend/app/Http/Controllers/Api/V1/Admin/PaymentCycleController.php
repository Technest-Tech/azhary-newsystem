<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Concerns\ResolvesActor;
use App\Http\Controllers\Controller;
use App\Models\CourseAuditLog;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Services\Cycle\CourseRecalculationService;
use App\Services\Cycle\PackageCycleService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PaymentCycleController extends Controller
{
    use ResolvesActor;

    public function __construct(
        private readonly PackageCycleService $cycles,
        private readonly CourseRecalculationService $recalculator,
    ) {
    }

    public function index(Request $request)
    {
        $studentId = $request->query('student_id');
        $status    = $request->query('status');

        $query = PaymentCycle::with('student');

        if ($studentId) {
            $query->where('student_id', $studentId)
                ->orderBy('round_number');
        } else {
            $query->orderBy('student_id')->orderBy('round_number');
        }

        if ($status) {
            $query->where('status', $status);
        }

        return response()->json($query->paginate((int) $request->query('per_page', 50)));
    }

    /**
     * Aggregate cycle stats for the payment dashboard header.
     * Returns money owed across awaiting/partial/overdue cycles plus
     * this-month's collected revenue and counts per status.
     */
    public function stats()
    {
        $base = PaymentCycle::query();

        $awaitingStatuses = [
            PaymentCycle::STATUS_AWAITING_PAYMENT,
            PaymentCycle::STATUS_PARTIAL,
            PaymentCycle::STATUS_OVERDUE,
        ];

        $awaiting = (clone $base)->whereIn('status', $awaitingStatuses);
        $awaitingCount = (clone $awaiting)->count();
        $awaitingDue = (float) (clone $awaiting)
            ->selectRaw('COALESCE(SUM(package_rate_amount - amount_paid), 0) as due')
            ->value('due');
        $awaitingTotal = (float) (clone $awaiting)->sum('package_rate_amount');

        $partialCount = (clone $base)->where('status', PaymentCycle::STATUS_PARTIAL)->count();

        $paidThisMonth = (float) (clone $base)
            ->where('status', PaymentCycle::STATUS_PAID)
            ->whereYear('paid_at', now()->year)
            ->whereMonth('paid_at', now()->month)
            ->sum('amount_paid');
        $paidLastMonth = (float) (clone $base)
            ->where('status', PaymentCycle::STATUS_PAID)
            ->whereYear('paid_at', now()->copy()->subMonth()->year)
            ->whereMonth('paid_at', now()->copy()->subMonth()->month)
            ->sum('amount_paid');

        $activeCount = (clone $base)->where('status', PaymentCycle::STATUS_ACTIVE)->count();
        $paidCount = (clone $base)->where('status', PaymentCycle::STATUS_PAID)->count();

        return response()->json([
            'awaiting_count' => $awaitingCount,
            'awaiting_due' => $awaitingDue,
            'awaiting_total' => $awaitingTotal,
            'partial_count' => $partialCount,
            'paid_this_month' => $paidThisMonth,
            'paid_last_month' => $paidLastMonth,
            'paid_this_month_label' => now()->translatedFormat('F Y'),
            'active_count' => $activeCount,
            'paid_count' => $paidCount,
        ]);
    }

    public function show(PaymentCycle $paymentCycle)
    {
        return response()->json(
            $paymentCycle->load(['student', 'courses', 'payments'])
        );
    }

    public function activate(Request $request, PaymentCycle $paymentCycle)
    {
        $validated = $request->validate([
            'amount' => 'nullable|numeric|min:0',
            'method' => 'nullable|string',
            'reference' => 'nullable|string',
            'note' => 'nullable|string',
            'reason' => 'nullable|string',
        ]);

        $result = $this->cycles->activatePayment(
            $paymentCycle,
            amount: isset($validated['amount']) ? (float) $validated['amount'] : null,
            method: $validated['method'] ?? null,
            reference: $validated['reference'] ?? null,
            recordedByAdminId: $this->actor($request)['id'] ?? null,
            note: $validated['note'] ?? null,
            actor: $this->actor($request),
            reason: $validated['reason'] ?? null,
        );

        $this->markCycleNotificationsRead($paymentCycle);

        return response()->json([
            'cycle' => $paymentCycle->fresh(),
            'active_cycle' => $result,
        ]);
    }

    public function forcePay(Request $request, PaymentCycle $paymentCycle)
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0',
            'method' => 'nullable|string',
            'reference' => 'nullable|string',
            'note' => 'nullable|string',
            'reason' => 'required|string',
        ]);

        $result = $this->cycles->forcePay(
            $paymentCycle,
            amount: (float) $validated['amount'],
            method: $validated['method'] ?? null,
            reference: $validated['reference'] ?? null,
            recordedByAdminId: $this->actor($request)['id'] ?? null,
            note: $validated['note'] ?? null,
            actor: $this->actor($request),
            reason: $validated['reason'],
        );

        $this->markCycleNotificationsRead($paymentCycle);

        return response()->json($result);
    }

    public function rollback(Request $request, PaymentCycle $paymentCycle)
    {
        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        $result = $this->cycles->rollbackActivation(
            $paymentCycle,
            actor: $this->actor($request),
            reason: $validated['reason'],
        );

        return response()->json($result);
    }

    public function update(Request $request, PaymentCycle $paymentCycle)
    {
        $validated = $request->validate([
            'package_limit_hours' => 'sometimes|numeric|min:0',
            'package_rate_amount' => 'sometimes|numeric|min:0',
            'notes' => 'nullable|string',
            'reason' => 'required|string',
        ]);

        DB::transaction(function () use ($paymentCycle, $validated, $request) {
            $before = $paymentCycle->only(['package_limit_hours', 'package_limit_minutes', 'package_rate_amount', 'notes']);

            if (array_key_exists('package_limit_hours', $validated)) {
                $paymentCycle->package_limit_hours = $validated['package_limit_hours'];
                $paymentCycle->package_limit_minutes = (int) round($validated['package_limit_hours'] * 60);
            }
            if (array_key_exists('package_rate_amount', $validated)) {
                $paymentCycle->package_rate_amount = $validated['package_rate_amount'];
            }
            if (array_key_exists('notes', $validated)) {
                $paymentCycle->notes = $validated['notes'];
            }
            $paymentCycle->save();

            CourseAuditLog::create([
                'course_id' => null,
                'payment_cycle_id' => $paymentCycle->id,
                'actor_type' => $this->actor($request)['type'] ?? null,
                'actor_id' => $this->actor($request)['id'] ?? null,
                'action' => 'cycle_terms_updated',
                'before' => $before,
                'after' => $paymentCycle->fresh()->only(['package_limit_hours', 'package_limit_minutes', 'package_rate_amount', 'notes']),
                'reason' => $validated['reason'],
            ]);

            $this->recalculator->recalculate($paymentCycle);
        });

        return response()->json($paymentCycle->fresh());
    }

    private function markCycleNotificationsRead(PaymentCycle $paymentCycle): void
    {
        Notification::where('is_read', false)
            ->where('student_id', $paymentCycle->student_id)
            ->whereIn('type', [
                Notification::TYPE_PACKAGE_COMPLETION,
                Notification::TYPE_CYCLE_ACTIVATED,
            ])
            ->whereJsonContains('metadata->payment_cycle_id', $paymentCycle->id)
            ->update(['is_read' => true]);
    }
}
