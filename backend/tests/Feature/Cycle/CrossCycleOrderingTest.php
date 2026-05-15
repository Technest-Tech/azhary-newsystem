<?php

namespace Tests\Feature\Cycle;

use App\Models\Admin;
use App\Models\Course;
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
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Tests covering ordering and recalculation correctness across three scenarios
 * that were previously undertested:
 *
 *   A. Payment activation: round 2 (already active) has courses from before
 *      payment — they must be ordered by date after activation.
 *
 *   B. Course date update: changing a course's date within the same round
 *      must re-sequence all lessons in that round by the new date order.
 *
 *   C. moveCycle: moving a course from the active round into a closed
 *      (awaiting/partial) round must force-recalculate BOTH cycles so totals
 *      and lesson numbers are correct on each side.
 */
class CrossCycleOrderingTest extends TestCase
{
    use RefreshDatabase;

    private CourseSubmissionService $submissions;
    private PackageCycleService $cycles;
    private CourseRecalculationService $recalculator;
    private Admin $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->recalculator = new CourseRecalculationService();
        $notifications      = new NotificationService();
        $splitter           = new CourseSplitService($this->recalculator, $notifications);
        $this->cycles       = new PackageCycleService($this->recalculator, $splitter, $notifications);
        $absences           = new AbsenceApprovalService($this->recalculator, $splitter, $this->cycles, $notifications);
        $this->submissions  = new CourseSubmissionService(
            $this->cycles,
            $this->recalculator,
            $splitter,
            $absences,
            $notifications,
        );

        $this->admin = Admin::factory()->create();
        Sanctum::actingAs($this->admin);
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

    private function submit(Student $student, string $date, string $time, int $minutes, string $status = Course::STATUS_PRESENT): Course
    {
        return $this->submissions->submit($student, [
            'duration_hours'   => intdiv($minutes, 60),
            'duration_minutes' => $minutes % 60,
            'course_date'      => $date,
            'class_time'       => $time,
            'status'           => $status,
        ]);
    }

    // ─────────────────────────────────────────────────────────────────
    // A. Payment activation preserves correct ordering in round 2
    // ─────────────────────────────────────────────────────────────────

    /**
     * Round 2 already holds sessions when round 1 is paid.
     * After activation the round-2 courses must be ordered by date.
     */
    public function test_payment_activation_reorders_existing_round2_courses_by_date(): void
    {
        // 3-hour package: round 1 = 60 min, leaving 120 min headroom in round 2
        // so the two additional submissions don't accidentally fill round 2.
        $student = $this->makeStudent(hours: 3, rate: 60.00);

        // Fill round 1 (60 min of a 180-min limit) — we need round 1 exactly full.
        // Use a 180-min (3h) first submit to exactly fill round 1.
        $this->submit($student, '2026-01-01', '10:00', 180);

        $r2 = $this->cycles->currentActiveCycle($student);

        // Add two sessions into round 2 in reverse date order (30+30 = 60 min, well under 180).
        $this->submit($student, '2026-02-10', '09:00', 30);
        $this->submit($student, '2026-02-05', '14:00', 30); // earlier date, submitted second

        // Round 2 is still active (only 60 of 180 consumed); verify order after activation.
        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $active = $this->cycles->activatePayment($r1, amount: 60.00);

        $this->assertSame($r2->id, $active->id);

        $courses = Course::where('payment_cycle_id', $r2->id)
            ->orderBy('n_value_minutes')
            ->get();

        $this->assertCount(2, $courses);
        // Feb 5 has smaller n_value (lesson 1), Feb 10 is lesson 2.
        $this->assertSame('2026-02-05', $courses[0]->course_date->toDateString());
        $this->assertSame('2026-02-10', $courses[1]->course_date->toDateString());
        $this->assertSame('1', $courses[0]->name);
        $this->assertSame('2', $courses[1]->name);
    }

    /**
     * After payment activation, the round 2 API show response returns
     * courses in chronological order.
     */
    public function test_api_show_after_activation_returns_round2_courses_in_date_order(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);

        $this->submit($student, '2026-01-01', '10:00', 60); // fills round 1

        $r2 = $this->cycles->currentActiveCycle($student);

        // Submit to round 2 out of order.
        $this->submit($student, '2026-03-15', '08:00', 30);
        $this->submit($student, '2026-03-01', '16:00', 30);

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $this->cycles->activatePayment($r1, amount: 20.00);

        $response = $this->getJson("/api/v1/admin/payment-cycles/{$r2->id}");
        $response->assertOk();

        $dates = collect($response->json('courses'))
            ->map(fn($c) => substr((string) $c['course_date'], 0, 10))
            ->all();

        $this->assertSame(['2026-03-01', '2026-03-15'], $dates);
    }

    // ─────────────────────────────────────────────────────────────────
    // B. Updating a course's date within the same round re-sequences lessons
    // ─────────────────────────────────────────────────────────────────

    /**
     * Three lessons submitted in date order. Admin changes lesson 3's date
     * to be before lesson 1. Recalculation must re-number them correctly.
     */
    public function test_updating_course_date_reorders_lessons_in_same_cycle(): void
    {
        $student = $this->makeStudent(hours: 10);

        $c1 = $this->submit($student, '2026-01-10', '10:00', 60);
        $c2 = $this->submit($student, '2026-01-20', '10:00', 60);
        $c3 = $this->submit($student, '2026-01-30', '10:00', 60);

        // Confirm initial order.
        $this->assertSame('1', $c1->fresh()->name);
        $this->assertSame('2', $c2->fresh()->name);
        $this->assertSame('3', $c3->fresh()->name);

        // Move c3 to a date before c1.
        $this->patchJson("/api/v1/admin/courses/{$c3->id}", [
            'course_date' => '2026-01-05',
        ])->assertOk();

        // c3 (now Jan 5) → lesson 1, c1 (Jan 10) → lesson 2, c2 (Jan 20) → lesson 3.
        $this->assertSame('1', $c3->fresh()->name);
        $this->assertSame(60, $c3->fresh()->n_value_minutes);

        $this->assertSame('2', $c1->fresh()->name);
        $this->assertSame(120, $c1->fresh()->n_value_minutes);

        $this->assertSame('3', $c2->fresh()->name);
        $this->assertSame(180, $c2->fresh()->n_value_minutes);
    }

    /**
     * Updating the date also updates the cycle's total_minutes_consumed
     * (stays the same value here because no courses are removed, just reordered).
     */
    public function test_date_update_does_not_change_cycle_total_minutes(): void
    {
        $student = $this->makeStudent(hours: 10);

        $c1 = $this->submit($student, '2026-01-10', '10:00', 60);
        $c2 = $this->submit($student, '2026-01-20', '10:00', 90);

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(150, $cycle->total_minutes_consumed);

        // Change c2's date to before c1.
        $this->patchJson("/api/v1/admin/courses/{$c2->id}", ['course_date' => '2026-01-05'])->assertOk();

        $cycle->refresh();
        $this->assertSame(150, $cycle->total_minutes_consumed); // total unchanged
    }

    /**
     * Two courses on the same date are sub-sorted by class_time after a date update.
     */
    public function test_same_date_courses_sorted_by_class_time_after_update(): void
    {
        $student = $this->makeStudent(hours: 10);

        $morning = $this->submit($student, '2026-01-10', '09:00', 60);
        $evening = $this->submit($student, '2026-01-20', '18:00', 60);

        // Move the evening course to the same date as morning but keep later time.
        $this->patchJson("/api/v1/admin/courses/{$evening->id}", ['course_date' => '2026-01-10'])->assertOk();

        $morning->refresh();
        $evening->refresh();

        // 09:00 → lesson 1, 18:00 → lesson 2 (both on Jan 10).
        $this->assertSame('1', $morning->name);
        $this->assertSame('2', $evening->name);
        $this->assertSame(60, $morning->n_value_minutes);
        $this->assertSame(120, $evening->n_value_minutes);
    }

    // ─────────────────────────────────────────────────────────────────
    // C. moveCycle: force-recalculates both old and new cycles
    // ─────────────────────────────────────────────────────────────────

    /**
     * Moving a course from the active round into the awaiting round must
     * force-recalculate the awaiting round (previously skipped) so its
     * totals and lesson numbers reflect the moved course.
     */
    public function test_move_course_to_awaiting_cycle_recalculates_awaiting_cycle(): void
    {
        $student = $this->makeStudent(hours: 2); // 120-min limit

        // Round 1: two 30-min sessions → 60 min consumed, still active.
        $r1_c1 = $this->submit($student, '2026-01-01', '09:00', 30);
        $r1_c2 = $this->submit($student, '2026-01-02', '09:00', 30);

        // Fill round 1 with a 60-min session → round 1 goes AWAITING, round 2 opens.
        $this->submit($student, '2026-01-03', '09:00', 60);

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $r2 = PaymentCycle::where('student_id', $student->id)->where('round_number', 2)->first();

        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);
        $this->assertSame(120, $r1->total_minutes_consumed);

        // Add a course to round 2.
        $r2_c1 = $this->submit($student, '2026-02-01', '10:00', 40);
        $r2->refresh();
        $this->assertSame(40, $r2->total_minutes_consumed);

        // Move $r2_c1 from round 2 → round 1 via the API.
        $response = $this->postJson("/api/v1/admin/courses/{$r2_c1->id}/move-cycle", [
            'target_payment_cycle_id' => $r1->id,
            'reason'                  => 'admin correction: this session belongs to round 1',
        ]);
        $response->assertOk();
        $this->assertSame($r1->id, $response->json('payment_cycle.id'));

        // Round 2 must be recalculated: 0 min remaining (course moved out).
        $r2->refresh();
        $this->assertSame(0, $r2->total_minutes_consumed);

        // Round 1 must be force-recalculated: 160 min (120 + 40).
        $r1->refresh();
        $this->assertSame(160, $r1->total_minutes_consumed);

        // The moved course must have a proper lesson number in round 1 now.
        $movedCourse = Course::find($r2_c1->id);
        $this->assertNotEquals('0', $movedCourse->name);
        $this->assertGreaterThan(0, $movedCourse->n_value_minutes);
    }

    /**
     * Moving a course from an awaiting cycle back to the active cycle
     * recalculates both correctly.
     */
    public function test_move_course_from_awaiting_to_active_recalculates_both(): void
    {
        $student = $this->makeStudent(hours: 2); // 120-min limit

        // Three courses in round 1: first two fill it, third is the "accidental" one.
        $r1_c1 = $this->submit($student, '2026-01-01', '09:00', 60);
        $r1_c2 = $this->submit($student, '2026-01-02', '09:00', 60);
        // Round 1 now AWAITING, round 2 opened.

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $r2 = PaymentCycle::where('student_id', $student->id)->where('round_number', 2)->first();

        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);
        $this->assertSame(120, $r1->total_minutes_consumed);

        // Move r1_c2 back to round 2 (the active cycle).
        $response = $this->postJson("/api/v1/admin/courses/{$r1_c2->id}/move-cycle", [
            'target_payment_cycle_id' => $r2->id,
            'reason'                  => 'admin correction: session should be in round 2',
        ]);
        $response->assertOk();

        // Round 1: only r1_c1 remains → 60 min.
        $r1->refresh();
        $this->assertSame(60, $r1->total_minutes_consumed);
        // Round 1 still AWAITING (status is not changed by recalculation).
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);

        // r1_c1 is now lesson 1 with 60 n_value_minutes in round 1.
        $r1_c1->refresh();
        $this->assertSame('1', $r1_c1->name);
        $this->assertSame(60, $r1_c1->n_value_minutes);

        // Round 2: r1_c2 arrived, recalculated → lesson 1 with 60 n_value_minutes.
        $r2->refresh();
        $this->assertSame(60, $r2->total_minutes_consumed);

        $r1_c2->refresh();
        $this->assertSame($r2->id, $r1_c2->payment_cycle_id);
        $this->assertSame('1', $r1_c2->name);
        $this->assertSame(60, $r1_c2->n_value_minutes);
    }

    /**
     * Moving a course to a non-active cycle does NOT change the cycle's status —
     * an awaiting cycle stays awaiting even if the total now differs from the limit.
     */
    public function test_moving_course_to_awaiting_cycle_does_not_change_its_status(): void
    {
        $student = $this->makeStudent(hours: 1); // 60-min limit

        $this->submit($student, '2026-01-01', '10:00', 60); // fills round 1
        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $r2 = $this->cycles->currentActiveCycle($student);

        $extra = $this->submit($student, '2026-02-01', '10:00', 30);

        $this->postJson("/api/v1/admin/courses/{$extra->id}/move-cycle", [
            'target_payment_cycle_id' => $r1->id,
            'reason'                  => 'test',
        ])->assertOk();

        // Round 1 still AWAITING (recalculation never flips the status).
        $r1->refresh();
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);

        // Round 2 is still ACTIVE (0 minutes consumed after the only course was moved out).
        $r2->refresh();
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $r2->status);
        $this->assertSame(0, $r2->total_minutes_consumed);
    }

    /**
     * moveCycle clears the is_manual_n_value flag on the moved course so that
     * recalculation can assign a fresh sequence number in the target cycle.
     */
    public function test_move_cycle_clears_manual_n_value_flag(): void
    {
        $student = $this->makeStudent(hours: 10);
        $cycle   = $this->cycles->openInitialCycle($student);

        $course = $this->submit($student, '2026-01-01', '10:00', 60);

        // Admin pins a manual n_value.
        $course->is_manual_n_value = true;
        $course->n_value_minutes   = 500;
        $course->save();

        // Create a second cycle to move into.
        $r2 = PaymentCycle::create([
            'student_id'           => $student->id,
            'round_number'         => 2,
            'package_limit_hours'  => 10,
            'package_limit_minutes' => 600,
            'package_rate_amount'  => 80,
            'status'               => PaymentCycle::STATUS_ACTIVE,
            'opened_at'            => now(),
        ]);

        $this->postJson("/api/v1/admin/courses/{$course->id}/move-cycle", [
            'target_payment_cycle_id' => $r2->id,
            'reason'                  => 'test',
        ])->assertOk();

        $course->refresh();
        $this->assertFalse((bool) $course->is_manual_n_value);
        $this->assertSame(60, $course->n_value_minutes); // assigned by recalculation
    }

    // ─────────────────────────────────────────────────────────────────
    // D. Recalculation status gates
    // ─────────────────────────────────────────────────────────────────

    /**
     * Paid and cancelled cycles are NEVER recalculated, even with $force = true,
     * so their historical snapshot is immutable.
     */
    public function test_recalculate_never_touches_paid_or_cancelled_cycles(): void
    {
        $student = $this->makeStudent(hours: 1, rate: 20.00);

        $this->submit($student, '2026-01-01', '10:00', 60);

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $this->cycles->activatePayment($r1, amount: 20.00);
        $r1->refresh();
        $this->assertSame(PaymentCycle::STATUS_PAID, $r1->status);
        $originalTotal = $r1->total_minutes_consumed;

        // Force-recalculate a PAID cycle — must be a no-op.
        $returned = $this->recalculator->recalculate($r1, force: true);
        $this->assertSame($originalTotal, $returned->total_minutes_consumed);

        // Cancelled cycle is also immutable.
        $cancelledCycle = PaymentCycle::create([
            'student_id'            => $student->id,
            'round_number'          => 99,
            'package_limit_hours'   => 4,
            'package_limit_minutes' => 240,
            'package_rate_amount'   => 80,
            'status'                => PaymentCycle::STATUS_CANCELLED,
            'opened_at'             => now(),
            'total_minutes_consumed' => 42,
        ]);

        $returned = $this->recalculator->recalculate($cancelledCycle, force: true);
        $this->assertSame(42, $returned->total_minutes_consumed);
    }

    /**
     * Awaiting cycle IS recalculated when $force = true.
     */
    public function test_recalculate_with_force_updates_awaiting_cycle_totals(): void
    {
        $student = $this->makeStudent(hours: 2); // 120-min limit

        $this->submit($student, '2026-01-01', '10:00', 60);
        $c2 = $this->submit($student, '2026-01-02', '10:00', 60); // fills round 1

        $r1 = PaymentCycle::where('student_id', $student->id)->where('round_number', 1)->first();
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $r1->status);
        $this->assertSame(120, $r1->total_minutes_consumed);

        // Artificially corrupt the total so we can verify force-recalculate fixes it.
        $r1->total_minutes_consumed = 999;
        $r1->save();

        $recalculated = $this->recalculator->recalculate($r1, force: true);
        $this->assertSame(120, $recalculated->total_minutes_consumed);
    }
}
