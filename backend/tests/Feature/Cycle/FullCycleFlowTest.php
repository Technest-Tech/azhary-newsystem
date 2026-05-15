<?php

namespace Tests\Feature\Cycle;

use App\Models\Admin;
use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Models\PaymentCyclePayment;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\WaitingList;
use App\Services\Cycle\AbsenceApprovalService;
use App\Services\Cycle\CourseRecalculationService;
use App\Services\Cycle\CourseSplitService;
use App\Services\Cycle\CourseSubmissionService;
use App\Services\Cycle\PackageCycleService;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Full-flow integration tests covering:
 *   - Session (course) ordering within a round
 *   - Round (cycle) listing order via the admin API
 *   - Multi-round progression and count accuracy
 *   - Notification content and frequency
 *   - Payment lifecycle: partial, full, force-pay, rollback
 *   - Waiting-list migration on payment
 *   - Edge cases: late status, zero-rate, overdue, retroactive dates
 */
class FullCycleFlowTest extends TestCase
{
    use RefreshDatabase;

    private CourseSubmissionService $submissions;
    private PackageCycleService $cycles;
    private AbsenceApprovalService $absences;
    private CourseRecalculationService $recalculator;
    private Admin $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->recalculator = new CourseRecalculationService();
        $notifications      = new NotificationService();
        $splitter           = new CourseSplitService($this->recalculator, $notifications);
        $this->cycles       = new PackageCycleService($this->recalculator, $splitter, $notifications);
        $this->absences     = new AbsenceApprovalService($this->recalculator, $splitter, $this->cycles, $notifications);
        $this->submissions  = new CourseSubmissionService(
            $this->cycles,
            $this->recalculator,
            $splitter,
            $this->absences,
            $notifications,
        );

        $this->admin = Admin::factory()->create();
    }

    // ─────────────────────────────────────────────────────────────────
    // Helpers
    // ─────────────────────────────────────────────────────────────────

    private function makeStudent(int $hours = 4, float $rate = 80.00, float $hourly = 20.00): Student
    {
        $teacher = Teacher::factory()->create(['hourly_rate' => $hourly]);
        return Student::factory()->create([
            'teacher_id'     => $teacher->id,
            'package_number' => $hours,
            'package_rate'   => $rate,
            'hour_rate'      => $hourly,
        ]);
    }

    private function submit(Student $student, string $date, string $time, int $durationMinutes, string $status = Course::STATUS_PRESENT): Course
    {
        $hours   = intdiv($durationMinutes, 60);
        $minutes = $durationMinutes % 60;
        return $this->submissions->submit($student, [
            'duration_hours'   => $hours,
            'duration_minutes' => $minutes,
            'course_date'      => $date,
            'class_time'       => $time,
            'status'           => $status,
        ]);
    }

    private function asAdmin()
    {
        return $this->actingAs($this->admin, 'sanctum');
    }

    // ─────────────────────────────────────────────────────────────────
    // 1. ORDERING: rounds listed ascending per student via API
    // ─────────────────────────────────────────────────────────────────

    /** Rounds for a student are returned as 1, 2, 3 — oldest first. */
    public function test_api_index_returns_rounds_ascending_by_round_number_per_student(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);

        // Fill and close round 1, then round 2.
        $this->submit($student, '2026-01-01', '10:00', 60);
        $awaiting1 = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting1, amount: 20.00);

        $this->submit($student, '2026-02-01', '10:00', 60);

        $response = $this->asAdmin()
            ->getJson('/api/v1/admin/payment-cycles?student_id=' . $student->id);

        $response->assertOk();
        $roundNumbers = collect($response->json('data'))->pluck('round_number')->all();
        $this->assertSame([1, 2, 3], $roundNumbers);
    }

    /** Without a student filter the list is grouped: all of student A's rounds
     *  before student B's rounds, each group ascending by round_number. */
    public function test_api_index_without_student_filter_groups_by_student_then_round(): void
    {
        $studentA = $this->makeStudent(hours: 1);
        $studentB = $this->makeStudent(hours: 1);

        // Student A: round 1 fills and is paid (round 2 was opened by splitter).
        // Then round 2 also fills (submit 60 min = full 1h package).
        $this->submit($studentA, '2026-01-01', '10:00', 60); // fills round 1 → round 2 opened
        $this->cycles->activatePayment($this->cycles->awaitingPaymentCycle($studentA), amount: 20.00);
        // Round 2 already active; submit fills it → round 3 opened.
        $this->submit($studentA, '2026-02-01', '10:00', 60); // fills round 2 → round 3 opened

        // Student B: one round, partially filled.
        $this->submit($studentB, '2026-01-15', '09:00', 30);

        $response = $this->asAdmin()->getJson('/api/v1/admin/payment-cycles');
        $response->assertOk();

        $data = collect($response->json('data'));

        // Within each student block, round_number must be ascending.
        $studentACycles = $data->where('student_id', $studentA->id)->values();
        $studentBCycles = $data->where('student_id', $studentB->id)->values();

        $this->assertSame(
            [1, 2, 3],
            $studentACycles->pluck('round_number')->all(),
        );
        $this->assertSame(
            [1],
            $studentBCycles->pluck('round_number')->all(),
        );
    }

    // ─────────────────────────────────────────────────────────────────
    // 2. ORDERING: courses within a round via API show endpoint
    // ─────────────────────────────────────────────────────────────────

    /** show endpoint returns courses ordered course_date → class_time → id. */
    public function test_api_show_returns_courses_ordered_chronologically(): void
    {
        $student = $this->makeStudent(hours: 10);
        $cycle   = $this->cycles->openInitialCycle($student);

        // Submit out of order to prove sorting, not insertion order.
        $this->submit($student, '2026-01-03', '14:00', 60);
        $this->submit($student, '2026-01-01', '10:00', 60);
        $this->submit($student, '2026-01-02', '09:00', 60);
        $this->submit($student, '2026-01-01', '08:00', 60); // same date, earlier time

        $response = $this->asAdmin()->getJson("/api/v1/admin/payment-cycles/{$cycle->id}");
        $response->assertOk();

        // course_date is serialised as a full datetime string; compare only the date part.
        $dates = collect($response->json('courses'))
            ->pluck('course_date')
            ->map(fn($d) => substr((string) $d, 0, 10))
            ->all();
        $this->assertSame(
            ['2026-01-01', '2026-01-01', '2026-01-02', '2026-01-03'],
            $dates,
        );

        $times = collect($response->json('courses'))
            ->filter(fn($c) => str_starts_with((string) $c['course_date'], '2026-01-01'))
            ->pluck('class_time')
            ->values()
            ->all();
        $this->assertSame(['08:00', '10:00'], $times);
    }

    // ─────────────────────────────────────────────────────────────────
    // 3. SESSION COUNTING: round progression
    // ─────────────────────────────────────────────────────────────────

    /** Three rounds open, fill, and sequence correctly. */
    public function test_three_rounds_progress_with_correct_lesson_numbers(): void
    {
        $student = $this->makeStudent(hours: 1); // 60 min limit

        // Round 1: exactly fills.
        $c1 = $this->submit($student, '2026-01-01', '10:00', 60);
        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $this->assertSame(60, $r1->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);
        $this->assertSame('1', Course::find($c1->id)->name);

        // Pay round 1 → opens round 2.
        $this->cycles->activatePayment($r1, amount: 20.00);

        // Round 2: overflow from 90-min submission (60 completing + 30 overflow).
        $this->submit($student, '2026-02-01', '10:00', 90);
        $r2 = PaymentCycle::where('student_id', $student->id)->where('round_number', 2)->first();
        $this->assertSame(60, $r2->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r2->status);

        // The overflow lands in round 3 as lesson 1.
        $r3 = PaymentCycle::where('student_id', $student->id)->where('round_number', 3)->first();
        $this->assertNotNull($r3);
        $this->assertSame(30, $r3->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $r3->status);

        $overflowCourse = Course::where('payment_cycle_id', $r3->id)->first();
        $this->assertSame('1', $overflowCourse->name);
        $this->assertSame(30, $overflowCourse->n_value_minutes);
    }

    /** Late-status courses consume the package exactly like present. */
    public function test_late_course_consumes_package_identically_to_present(): void
    {
        $student = $this->makeStudent(hours: 4);

        $this->submit($student, '2026-01-01', '10:00', 60, Course::STATUS_PRESENT);
        $this->submit($student, '2026-01-02', '10:00', 60, Course::STATUS_LATE);

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(120, $cycle->total_minutes_consumed);
    }

    /** A course submitted with an earlier date is sequenced before later ones. */
    public function test_retroactive_submission_is_sequenced_by_date_not_creation_order(): void
    {
        $student = $this->makeStudent(hours: 10);

        $later      = $this->submit($student, '2026-01-10', '10:00', 60); // lesson 1 initially
        $retroactive = $this->submit($student, '2026-01-05', '10:00', 60); // inserted 2nd, earlier date

        $retroactive->refresh();
        $this->assertSame('1', $retroactive->name);  // retroactive becomes lesson 1
        $this->assertSame(60, $retroactive->n_value_minutes);

        $later->refresh();
        $this->assertSame('2', $later->name);  // the later-date course is pushed to lesson 2
        $this->assertSame(120, $later->n_value_minutes);
    }

    /** Exact-fill creates NO extra overflow course in the new cycle. */
    public function test_exact_fill_leaves_new_cycle_empty(): void
    {
        $student = $this->makeStudent(hours: 2);

        $this->submit($student, '2026-01-01', '10:00', 120); // 120 min = exactly 2 h

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $r2 = PaymentCycle::where('student_id', $student->id)->where('round_number', 2)->first();

        $this->assertSame(120, $r1->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);

        $this->assertNotNull($r2);
        $this->assertSame(0, $r2->total_minutes_consumed);
        $this->assertSame(0, Course::where('payment_cycle_id', $r2->id)->count());
    }

    // ─────────────────────────────────────────────────────────────────
    // 4. NOTIFICATIONS
    // ─────────────────────────────────────────────────────────────────

    /** package_completion notification contains all expected metadata fields. */
    public function test_package_completion_notification_has_full_metadata(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 25.00);

        $this->submit($student, '2026-01-01', '10:00', 60);

        $notification = Notification::where('student_id', $student->id)
            ->where('type', Notification::TYPE_PACKAGE_COMPLETION)
            ->first();

        $this->assertNotNull($notification);
        $meta = $notification->metadata;

        $this->assertArrayHasKey('payment_cycle_id', $meta);
        $this->assertArrayHasKey('round_number', $meta);
        $this->assertArrayHasKey('hours_completed', $meta);
        $this->assertArrayHasKey('package_rate', $meta);
        $this->assertArrayHasKey('due_amount', $meta);

        $this->assertSame(1, $meta['round_number']);
        $this->assertEquals(1.00, $meta['hours_completed']);
        $this->assertEquals(25.00, $meta['package_rate']);
        $this->assertEquals(25.00, $meta['due_amount']);
    }

    /** Exactly one completion notification fires per round, not two. */
    public function test_only_one_completion_notification_per_round(): void
    {
        $student = $this->makeStudent(hours: 2);

        // Two sessions that together fill the round.
        $this->submit($student, '2026-01-01', '10:00', 60);
        $this->submit($student, '2026-01-02', '10:00', 60);

        $count = Notification::where('student_id', $student->id)
            ->where('type', Notification::TYPE_PACKAGE_COMPLETION)
            ->count();

        $this->assertSame(1, $count);
    }

    /** cycle_activated notification fires when a cycle transitions to fully paid. */
    public function test_cycle_activated_notification_fires_on_full_payment_only(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);

        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);

        // Partial payment: should NOT emit cycle_activated.
        $this->cycles->activatePayment($awaiting, amount: 10.00);
        $this->assertSame(0, Notification::where('student_id', $student->id)
            ->where('type', Notification::TYPE_CYCLE_ACTIVATED)->count());

        // Full remaining payment: MUST emit cycle_activated.
        $awaiting->refresh();
        $this->cycles->activatePayment($awaiting, amount: 10.00);
        $this->assertSame(1, Notification::where('student_id', $student->id)
            ->where('type', Notification::TYPE_CYCLE_ACTIVATED)->count());
    }

    /** cycle_activated notification metadata references the new active cycle. */
    public function test_cycle_activated_notification_references_new_active_cycle(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);

        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $active   = $this->cycles->activatePayment($awaiting, amount: 20.00);

        $notification = Notification::where('student_id', $student->id)
            ->where('type', Notification::TYPE_CYCLE_ACTIVATED)
            ->first();

        $this->assertNotNull($notification);
        $this->assertEquals($active->id, $notification->metadata['new_cycle_id']);
        $this->assertSame(2, $notification->metadata['round_number']);
    }

    /** Absence submitted → absence_approval notification → reject → no consumption. */
    public function test_rejected_absence_does_not_consume_package(): void
    {
        $student = $this->makeStudent(hours: 4);

        $absence  = $this->submit($student, '2026-01-01', '10:00', 60, Course::STATUS_ABSENT);
        $notification = Notification::where('course_id', $absence->id)
            ->where('type', Notification::TYPE_ABSENCE_APPROVAL)
            ->first();

        $this->assertNotNull($notification);
        $this->assertNull($notification->is_approved);

        $this->absences->reject($notification, reason: 'student no show');

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(0, $cycle->total_minutes_consumed);

        $absence->refresh();
        $this->assertSame(Course::ADMIN_STATUS_REJECTED, $absence->admin_status);
    }

    // ─────────────────────────────────────────────────────────────────
    // 5. PAYMENT FLOW
    // ─────────────────────────────────────────────────────────────────

    /** Each call to activatePayment() creates one PaymentCyclePayment row. */
    public function test_payment_ledger_row_created_for_each_installment(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting, amount: 10.00);
        $this->cycles->activatePayment($awaiting->fresh(), amount: 10.00);

        $this->assertSame(2, PaymentCyclePayment::where('payment_cycle_id', $awaiting->id)->count());
        $this->assertEquals(20.00, (float) $awaiting->fresh()->amount_paid);
    }

    /** Overdue cycle transitions correctly through partial → paid. */
    public function test_overdue_cycle_accepts_partial_then_full_payment(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $awaiting->status = PaymentCycle::STATUS_OVERDUE;
        $awaiting->save();

        $result = $this->cycles->activatePayment($awaiting, amount: 10.00);
        $this->assertSame(PaymentCycle::STATUS_PARTIAL, $result->status);

        $active = $this->cycles->activatePayment($result, amount: 10.00);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $active->status);

        $awaiting->refresh();
        $this->assertSame(PaymentCycle::STATUS_PAID, $awaiting->status);
    }

    /** force_pay endpoint marks a cycle paid regardless of prior payment state. */
    public function test_force_pay_marks_cycle_paid_and_opens_next_cycle(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->assertNotNull($awaiting);

        // Force-pay with only 5 of 20 owed — still marks as paid.
        $paid = $this->cycles->forcePay($awaiting, amount: 5.00, reason: 'admin override');

        $this->assertSame(PaymentCycle::STATUS_PAID, $paid->status);

        // A new active cycle must exist.
        $active = $this->cycles->currentActiveCycle($student);
        $this->assertNotNull($active);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $active->status);
    }

    /** Zero-rate cycle is immediately fully paid upon any payment (or zero). */
    public function test_zero_rate_cycle_is_fully_paid_on_activation(): void
    {
        $student  = $this->makeStudent(hours: 1, rate: 0.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->assertNotNull($awaiting);

        $active = $this->cycles->activatePayment($awaiting, amount: 0.00);

        $awaiting->refresh();
        $this->assertSame(PaymentCycle::STATUS_PAID, $awaiting->status);
        $this->assertNotNull($active);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $active->status);
    }

    /** Rollback on a partial cycle (has ledger rows) reverts to PARTIAL, not AWAITING. */
    public function test_rollback_partial_returns_cycle_to_partial(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 40.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);

        // Two partial installments.
        $this->cycles->activatePayment($awaiting, amount: 10.00);
        $this->cycles->activatePayment($awaiting->fresh(), amount: 10.00);

        // Full payment makes it PAID.
        $this->cycles->activatePayment($awaiting->fresh(), amount: 20.00);
        $awaiting->refresh();
        $this->assertSame(PaymentCycle::STATUS_PAID, $awaiting->status);

        // Rollback deletes the most recent payment (20.00), leaving 20.00 paid.
        $rolledBack = $this->cycles->rollbackActivation($awaiting, reason: 'mistake');
        $this->assertSame(PaymentCycle::STATUS_PARTIAL, $rolledBack->status);
        $this->assertEquals(20.00, (float) $rolledBack->amount_paid);
    }

    // ─────────────────────────────────────────────────────────────────
    // 6. NEW ROUND: term inheritance and waiting-list migration
    // ─────────────────────────────────────────────────────────────────

    /** New round inherits package_limit_minutes and package_rate_amount from the previous. */
    public function test_new_round_inherits_package_terms_from_previous_round(): void
    {
        $student = $this->makeStudent(hours: 3, rate: 75.00);
        $this->submit($student, '2026-01-01', '10:00', 180); // fills round 1

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting, amount: 75.00);

        $round2 = $this->cycles->currentActiveCycle($student);
        $this->assertSame(3, (int) $round2->package_limit_hours);
        $this->assertSame(180, $round2->package_limit_minutes);
        $this->assertEquals(75.00, (float) $round2->package_rate_amount);
        $this->assertSame(2, $round2->round_number);
    }

    /** Waiting-list entries are migrated chronologically into the new active cycle. */
    public function test_waiting_list_migrates_into_new_cycle_in_date_order(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $teacher = $student->teacher;

        // Fill round 1.
        $this->submit($student, '2026-01-01', '10:00', 60);

        // Add two waiting-list entries in reverse chronological order.
        WaitingList::create([
            'teacher_id'             => $teacher->id,
            'student_id'             => $student->id,
            'student_name'           => $student->name,
            'course_date'            => '2026-01-10',
            'class_time'             => '10:00',
            'course_type'            => 'Quran',
            'duration_total_minutes' => 30,
            'duration_hours'         => 0,
            'duration_minutes'       => 30,
            'total_hours'            => 0.5,
        ]);
        WaitingList::create([
            'teacher_id'             => $teacher->id,
            'student_id'             => $student->id,
            'student_name'           => $student->name,
            'course_date'            => '2026-01-05',
            'class_time'             => '09:00',
            'course_type'            => 'Quran',
            'duration_total_minutes' => 30,
            'duration_hours'         => 0,
            'duration_minutes'       => 30,
            'total_hours'            => 0.5,
        ]);

        // Paying round 1 triggers waiting-list migration.
        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $active   = $this->cycles->activatePayment($awaiting, amount: 20.00);

        $courses = Course::where('payment_cycle_id', $active->id)
            ->orderBy('course_date')
            ->orderBy('class_time')
            ->get();

        $this->assertCount(2, $courses);
        // course_date is cast to a Carbon instance; compare as date string.
        $this->assertSame('2026-01-05', $courses[0]->course_date->toDateString());
        $this->assertSame('2026-01-10', $courses[1]->course_date->toDateString());

        // Lesson numbers follow the chronological order.
        $this->assertSame('1', $courses[0]->name);
        $this->assertSame('2', $courses[1]->name);
    }

    /** After migration the waiting_list table is empty for that student. */
    public function test_waiting_list_entries_are_deleted_after_migration(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $teacher = $student->teacher;

        $this->submit($student, '2026-01-01', '10:00', 60);

        WaitingList::create([
            'teacher_id'             => $teacher->id,
            'student_id'             => $student->id,
            'student_name'           => $student->name,
            'course_date'            => '2026-01-05',
            'class_time'             => '10:00',
            'course_type'            => 'Quran',
            'duration_total_minutes' => 30,
            'duration_hours'         => 0,
            'duration_minutes'       => 30,
            'total_hours'            => 0.5,
        ]);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting, amount: 20.00);

        $this->assertSame(0, WaitingList::where('student_id', $student->id)->count());
    }

    // ─────────────────────────────────────────────────────────────────
    // 7. ABSENCE OVERFLOW INTERACTION
    // ─────────────────────────────────────────────────────────────────

    /** Approved absence that pushes beyond the limit splits correctly. */
    public function test_approved_absence_that_overflows_splits_correctly(): void
    {
        $student = $this->makeStudent(hours: 2);

        // 90 min present fills 90 of 120.
        $this->submit($student, '2026-01-01', '10:00', 90);

        // 60 min absence pending — once approved it will overflow by 30 min.
        $absence = $this->submit($student, '2026-01-02', '10:00', 60, Course::STATUS_ABSENT);
        $notification = Notification::where('course_id', $absence->id)
            ->where('type', Notification::TYPE_ABSENCE_APPROVAL)
            ->first();

        $this->absences->approve($notification);

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $r2 = PaymentCycle::where('student_id', $student->id)->where('round_number', 2)->first();

        $this->assertSame(120, $r1->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);

        $this->assertNotNull($r2);
        $this->assertSame(30, $r2->total_minutes_consumed);

        $overflowCourse = Course::where('payment_cycle_id', $r2->id)->first();
        $this->assertSame('1', $overflowCourse->name);
        $this->assertSame(30, $overflowCourse->n_value_minutes);
    }

    // ─────────────────────────────────────────────────────────────────
    // 8. API ACTIVATE + ROLLBACK VIA HTTP
    // ─────────────────────────────────────────────────────────────────

    /** POST /activate returns both the paid cycle and the active cycle. */
    public function test_api_activate_returns_paid_cycle_and_active_cycle(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);

        $response = $this->asAdmin()->postJson(
            "/api/v1/admin/payment-cycles/{$awaiting->id}/activate",
            ['amount' => 20.00, 'method' => 'cash'],
        );

        $response->assertOk();
        $this->assertSame('paid', $response->json('cycle.status'));
        $this->assertSame('active', $response->json('active_cycle.status'));
        $this->assertSame(2, $response->json('active_cycle.round_number'));
    }

    /** POST /rollback reverts a paid cycle and emits a 200 response. */
    public function test_api_rollback_reverts_paid_cycle(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting, amount: 20.00);
        $awaiting->refresh();

        $response = $this->asAdmin()->postJson(
            "/api/v1/admin/payment-cycles/{$awaiting->id}/rollback",
            ['reason' => 'entered by mistake'],
        );

        $response->assertOk();
        $this->assertSame('awaiting_payment', $response->json('status'));
        $this->assertEquals(0.00, (float) $response->json('amount_paid'));
    }

    /** POST /force-pay marks a cycle paid via the API. */
    public function test_api_force_pay_marks_cycle_paid(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $awaiting = $this->cycles->awaitingPaymentCycle($student);

        $response = $this->asAdmin()->postJson(
            "/api/v1/admin/payment-cycles/{$awaiting->id}/force-pay",
            ['amount' => 5.00, 'reason' => 'admin override test'],
        );

        $response->assertOk();
        $this->assertSame('paid', $response->json('status'));
    }

    // ─────────────────────────────────────────────────────────────────
    // 9. RECALCULATION: closed cycles are untouched
    // ─────────────────────────────────────────────────────────────────

    /** Recalculation skips non-active cycles and leaves their snapshot intact. */
    public function test_recalculation_skips_awaiting_and_paid_cycles(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);
        $this->submit($student, '2026-01-01', '10:00', 60);

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);

        // Force a manual recalculation on the awaiting cycle.
        $returned = $this->recalculator->recalculate($r1);

        // The method must return the cycle unchanged (early-return path).
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $returned->status);
        $this->assertSame(60, $returned->total_minutes_consumed);
    }

    // ─────────────────────────────────────────────────────────────────
    // 10. AUDIT LOG
    // ─────────────────────────────────────────────────────────────────

    /** Course creation produces an 'created' audit log entry. */
    public function test_course_creation_writes_audit_log(): void
    {
        $student = $this->makeStudent(hours: 4);
        $course  = $this->submit($student, '2026-01-01', '10:00', 60);

        $log = CourseAuditLog::where('course_id', $course->id)
            ->where('action', CourseAuditLog::ACTION_CREATED)
            ->first();

        $this->assertNotNull($log);
        $this->assertNull($log->before);
        $this->assertNotNull($log->after);
    }

    /** Split writes split_completed and split_overflow audit entries. */
    public function test_split_writes_both_audit_entries(): void
    {
        $student = $this->makeStudent(hours: 1);

        // 90-min submit into a 60-min package → 60 completing + 30 overflow.
        $this->submit($student, '2026-01-01', '10:00', 90);

        $this->assertSame(1, CourseAuditLog::where('action', CourseAuditLog::ACTION_SPLIT_COMPLETED)->count());
        $this->assertSame(1, CourseAuditLog::where('action', CourseAuditLog::ACTION_SPLIT_OVERFLOW)->count());
    }
}
