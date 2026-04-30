<?php

namespace Tests\Feature\Cycle;

use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Models\Student;
use App\Models\Teacher;
use App\Services\Cycle\AbsenceApprovalService;
use App\Services\Cycle\CourseRecalculationService;
use App\Services\Cycle\CourseSplitService;
use App\Services\Cycle\CourseSubmissionService;
use App\Services\Cycle\PackageCycleService;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PackageCycleFlowTest extends TestCase
{
    use RefreshDatabase;

    private CourseSubmissionService $submissions;
    private PackageCycleService $cycles;
    private AbsenceApprovalService $absences;
    private CourseRecalculationService $recalculator;

    protected function setUp(): void
    {
        parent::setUp();

        $this->recalculator = new CourseRecalculationService();
        $notifications = new NotificationService();
        $splitter = new CourseSplitService($this->recalculator, $notifications);
        $this->cycles = new PackageCycleService($this->recalculator, $splitter, $notifications);
        $this->absences = new AbsenceApprovalService($this->recalculator, $splitter, $this->cycles, $notifications);
        $this->submissions = new CourseSubmissionService(
            $this->cycles,
            $this->recalculator,
            $splitter,
            $this->absences,
            $notifications,
        );
    }

    private function makeStudent(int $packageNumber = 4, float $packageRate = 80.00, float $hourlyRate = 20.00): Student
    {
        $teacher = Teacher::factory()->create(['hourly_rate' => $hourlyRate]);
        return Student::factory()->create([
            'teacher_id' => $teacher->id,
            'package_number' => $packageNumber,
            'package_rate' => $packageRate,
            'hour_rate' => $hourlyRate,
        ]);
    }

    public function test_initial_cycle_is_opened_with_student_package_terms(): void
    {
        $student = $this->makeStudent(packageNumber: 5, packageRate: 100.00);

        $cycle = $this->cycles->openInitialCycle($student);

        $this->assertSame(1, $cycle->round_number);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $cycle->status);
        $this->assertEquals(5, (int) $cycle->package_limit_hours);
        $this->assertSame(300, $cycle->package_limit_minutes);
        $this->assertEquals(100.00, (float) $cycle->package_rate_amount);
    }

    public function test_open_initial_cycle_is_idempotent(): void
    {
        $student = $this->makeStudent();

        $first = $this->cycles->openInitialCycle($student);
        $second = $this->cycles->openInitialCycle($student);

        $this->assertSame($first->id, $second->id);
        $this->assertSame(1, PaymentCycle::where('student_id', $student->id)->count());
    }

    public function test_present_courses_accumulate_n_value_in_minutes_then_decimal(): void
    {
        $student = $this->makeStudent(packageNumber: 4);

        $c1 = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 30,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        $c2 = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 30,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $this->assertSame(90, $c1->n_value_minutes);
        $this->assertSame(180, $c2->n_value_minutes);
        $this->assertSame('1', $c1->name);
        $this->assertSame('2', $c2->name);

        $cycle = $this->cycles->currentActiveCycle($student);
        $this->assertSame(180, $cycle->total_minutes_consumed);
        $this->assertEquals(3.00, (float) $cycle->total_hours_consumed);
    }

    public function test_no_floating_point_drift_over_many_lessons(): void
    {
        // Old system did h + m/60 in floats; ten 1h6m lessons drift. With integer
        // minutes the total is exactly 660 minutes = 11 hours.
        $student = $this->makeStudent(packageNumber: 100);

        for ($i = 0; $i < 10; $i++) {
            $this->submissions->submit($student, [
                'duration_hours' => 1, 'duration_minutes' => 6,
                'course_date' => '2026-01-' . str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT),
                'class_time' => '10:00',
                'status' => Course::STATUS_PRESENT,
            ]);
        }

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(660, $cycle->total_minutes_consumed);
        $this->assertEquals(11.00, (float) $cycle->total_hours_consumed);
    }

    public function test_course_overflow_splits_course_into_completing_and_overflow_in_new_active_cycle(): void
    {
        $student = $this->makeStudent(packageNumber: 4);

        $this->submissions->submit($student, [
            'duration_hours' => 3, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        // Submitting 2h: split into 1h completing (round 1) + 1h overflow (round 2).
        $this->submissions->submit($student, [
            'duration_hours' => 2, 'duration_minutes' => 0,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $awaiting = PaymentCycle::where('student_id', $student->id)
            ->where('status', PaymentCycle::STATUS_AWAITING_PAYMENT)->first();
        $active = PaymentCycle::where('student_id', $student->id)
            ->where('status', PaymentCycle::STATUS_ACTIVE)->first();

        $this->assertNotNull($awaiting);
        $this->assertSame(1, $awaiting->round_number);
        $this->assertSame(240, $awaiting->total_minutes_consumed);

        $this->assertNotNull($active);
        $this->assertSame(2, $active->round_number);

        $overflow = Course::where('payment_cycle_id', $active->id)->first();
        $this->assertNotNull($overflow);
        $this->assertSame(60, $overflow->duration_total_minutes);
        // Overflow gets sequenced as lesson 1 in the new active cycle.
        $this->assertSame('1', $overflow->name);
        $this->assertSame(60, $overflow->n_value_minutes);
    }

    public function test_package_completion_emits_progress_notification(): void
    {
        $student = $this->makeStudent(packageNumber: 2);

        $this->submissions->submit($student, [
            'duration_hours' => 2, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $notification = Notification::where('student_id', $student->id)
            ->where('type', Notification::TYPE_PACKAGE_COMPLETION)
            ->first();
        $this->assertNotNull($notification);
        $this->assertEquals(80.00, (float) $notification->metadata['package_rate']);
    }

    public function test_pending_absence_does_not_consume_package_until_approved(): void
    {
        $student = $this->makeStudent(packageNumber: 4);

        $absence = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_ABSENT,
        ]);

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(0, $cycle->total_minutes_consumed);
        $this->assertSame(Course::ADMIN_STATUS_PENDING, $absence->admin_status);

        $notification = Notification::where('course_id', $absence->id)
            ->where('type', Notification::TYPE_ABSENCE_APPROVAL)
            ->first();
        $this->assertNotNull($notification);
        $this->assertNull($notification->is_approved);

        $this->absences->approve($notification);

        $cycle->refresh();
        $absence->refresh();
        $this->assertSame(60, $cycle->total_minutes_consumed);
        $this->assertSame(Course::ADMIN_STATUS_APPROVED, $absence->admin_status);
        $this->assertSame('1', $absence->name);
    }

    public function test_present_course_auto_approves_pending_absences_and_logs_them(): void
    {
        $student = $this->makeStudent(packageNumber: 10);

        $absence = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_ABSENT,
        ]);

        $present = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $absence->refresh();
        $this->assertSame(Course::ADMIN_STATUS_APPROVED, $absence->admin_status);

        $autoNotification = Notification::where('course_id', $absence->id)
            ->where('type', Notification::TYPE_AUTO_APPROVAL)
            ->first();
        $this->assertNotNull($autoNotification);
        $this->assertSame(true, (bool) $autoNotification->is_approved);

        $auditLogs = CourseAuditLog::where('course_id', $absence->id)
            ->where('action', CourseAuditLog::ACTION_AUTO_APPROVED)
            ->get();
        $this->assertCount(1, $auditLogs);
    }

    public function test_full_payment_activation_marks_awaiting_paid_and_keeps_active(): void
    {
        $student = $this->makeStudent(packageNumber: 2, packageRate: 40.00);

        // Round 1 fills exactly with this 2h submission, splitter opens round 2.
        $this->submissions->submit($student, [
            'duration_hours' => 2, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        // Goes into round 2 as lesson 1.
        $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->assertNotNull($awaiting);
        $this->assertSame(1, $awaiting->round_number);

        $active = $this->cycles->activatePayment($awaiting, amount: 40.00);

        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $active->status);
        $this->assertSame(2, $active->round_number);

        $awaiting->refresh();
        $this->assertSame(PaymentCycle::STATUS_PAID, $awaiting->status);
        $this->assertNotNull($awaiting->paid_at);

        $overflowCourse = Course::where('payment_cycle_id', $active->id)->first();
        $this->assertNotNull($overflowCourse);
        $this->assertSame('1', $overflowCourse->name);
        $this->assertSame(60, $overflowCourse->n_value_minutes);
    }

    public function test_partial_payment_keeps_cycle_partial_and_active_cycle_unchanged(): void
    {
        $student = $this->makeStudent(packageNumber: 2, packageRate: 40.00);

        $this->submissions->submit($student, [
            'duration_hours' => 2, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $result = $this->cycles->activatePayment($awaiting, amount: 20.00);

        $this->assertSame(PaymentCycle::STATUS_PARTIAL, $result->status);
        $this->assertEquals(20.00, (float) $result->amount_paid);
        $this->assertSame(1, $result->round_number);

        // The next active cycle (round 2) was opened by the splitter at overflow
        // time; partial payment does not affect it.
        $active = $this->cycles->currentActiveCycle($student);
        $this->assertNotNull($active);
        $this->assertSame(2, $active->round_number);
    }

    public function test_partial_then_remainder_marks_cycle_paid(): void
    {
        $student = $this->makeStudent(packageNumber: 2, packageRate: 40.00);

        $this->submissions->submit($student, [
            'duration_hours' => 2, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting, amount: 20.00);

        $awaiting = $awaiting->fresh();
        $this->assertSame(PaymentCycle::STATUS_PARTIAL, $awaiting->status);

        $active = $this->cycles->activatePayment($awaiting, amount: 20.00);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $active->status);
        $this->assertSame(2, $active->round_number);

        $awaiting->refresh();
        $this->assertSame(PaymentCycle::STATUS_PAID, $awaiting->status);
        $this->assertEquals(40.00, (float) $awaiting->amount_paid);
    }

    public function test_rollback_returns_paid_cycle_to_awaiting(): void
    {
        $student = $this->makeStudent(packageNumber: 2, packageRate: 40.00);

        $this->submissions->submit($student, [
            'duration_hours' => 2, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting, amount: 40.00);
        $awaiting->refresh();
        $this->assertSame(PaymentCycle::STATUS_PAID, $awaiting->status);

        $rolledBack = $this->cycles->rollbackActivation($awaiting, reason: 'wrong activation');

        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $rolledBack->status);
        $this->assertSame(1, $rolledBack->round_number);
        $this->assertEquals(0.00, (float) $rolledBack->amount_paid);
        $this->assertNull($rolledBack->paid_at);
    }

    public function test_free_course_does_not_consume_package(): void
    {
        $student = $this->makeStudent(packageNumber: 4);

        $this->submissions->submit($student, [
            'duration_hours' => 2, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_FREE,
        ]);
        $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(60, $cycle->total_minutes_consumed);
    }

    public function test_revert_approval_returns_course_to_rejected(): void
    {
        $student = $this->makeStudent(packageNumber: 4);

        $absence = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_ABSENT,
        ]);
        $notification = Notification::where('course_id', $absence->id)->first();
        $this->absences->approve($notification);

        $absence->refresh();
        $this->assertSame(Course::ADMIN_STATUS_APPROVED, $absence->admin_status);

        $reverted = $this->absences->revertApproval($absence, reason: 'admin error');
        $this->assertSame(Course::ADMIN_STATUS_REJECTED, $reverted->admin_status);

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(0, $cycle->total_minutes_consumed);
    }

    public function test_recalculation_renumbers_lessons_when_course_deleted_in_middle(): void
    {
        $student = $this->makeStudent(packageNumber: 10);

        $c1 = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        $c2 = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        $c3 = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-03', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $c2->delete();
        $cycle = $this->cycles->currentActiveCycle($student);
        $this->recalculator->recalculate($cycle);

        $c1->refresh();
        $c3->refresh();
        $this->assertSame('1', $c1->name);
        $this->assertSame('2', $c3->name);
        $this->assertSame(120, $c3->n_value_minutes);
    }

    public function test_manual_n_value_anchor_is_respected(): void
    {
        $student = $this->makeStudent(packageNumber: 10);

        $c1 = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        $c2 = $this->submissions->submit($student, [
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        // Admin overrides c1 to anchor at 5 hours (300 minutes).
        $c1->is_manual_n_value = true;
        $c1->n_value_minutes = 300;
        $c1->save();

        $cycle = $this->cycles->currentActiveCycle($student);
        $this->recalculator->recalculate($cycle);

        $c2->refresh();
        $this->assertSame(360, $c2->n_value_minutes);
    }
}
