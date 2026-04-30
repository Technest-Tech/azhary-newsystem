<?php

namespace Tests\Feature\Cycle;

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
use Tests\TestCase;

/**
 * Concurrency-flavoured tests for the cycle pipeline. SQLite in-memory does
 * not give us real parallel writers, but we can drive the same code paths
 * sequentially with two-different-teacher submissions that both target the
 * same student, near the package boundary, and assert no double-counting,
 * no double-split, exactly one progress notification, and consistent totals.
 */
class ConcurrentSubmissionTest extends TestCase
{
    use RefreshDatabase;

    private CourseSubmissionService $submissions;
    private PackageCycleService $cycles;

    protected function setUp(): void
    {
        parent::setUp();

        $recalculator = new CourseRecalculationService();
        $notifications = new NotificationService();
        $splitter = new CourseSplitService($recalculator, $notifications);
        $this->cycles = new PackageCycleService($recalculator, $splitter, $notifications);
        $absences = new AbsenceApprovalService($recalculator, $splitter, $this->cycles, $notifications);
        $this->submissions = new CourseSubmissionService(
            $this->cycles,
            $recalculator,
            $splitter,
            $absences,
            $notifications,
        );
    }

    public function test_two_teachers_filling_to_exact_limit_does_not_double_count(): void
    {
        // Package = 2h, each teacher submits 1h on the same date — total
        // exactly fills round 1 with no overflow.
        $teacherA = Teacher::factory()->create(['hourly_rate' => 20]);
        $teacherB = Teacher::factory()->create(['hourly_rate' => 25]);
        $student = Student::factory()->create([
            'teacher_id' => $teacherA->id,
            'package_number' => 2,
            'package_rate' => 40.00,
            'hour_rate' => 20.00,
        ]);

        $a = $this->submissions->submit($student, [
            'teacher_id' => $teacherA->id,
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-05-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        $b = $this->submissions->submit($student, [
            'teacher_id' => $teacherB->id,
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-05-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $round1 = PaymentCycle::where('student_id', $student->id)
            ->where('round_number', 1)->first();
        $round2 = PaymentCycle::where('student_id', $student->id)
            ->where('round_number', 2)->first();

        // Round 1 is exactly full, awaiting payment, both courses sequenced.
        $this->assertSame(120, $round1->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $round1->status);
        $this->assertSame(2, Course::where('payment_cycle_id', $round1->id)->count());
        $this->assertSame('1', Course::find($a->id)->name);
        $this->assertSame('2', Course::find($b->id)->name);

        // Round 2 was opened by the splitter for future submissions.
        $this->assertNotNull($round2);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $round2->status);
        $this->assertSame(0, $round2->total_minutes_consumed);

        // Exactly one package_completion notification fired.
        $count = \App\Models\Notification::where('student_id', $student->id)
            ->where('type', \App\Models\Notification::TYPE_PACKAGE_COMPLETION)
            ->count();
        $this->assertSame(1, $count);
    }

    public function test_two_teachers_each_overflowing_results_in_one_split_only(): void
    {
        // Package = 1h; teacher A submits 1h (fits exactly), teacher B submits
        // 1h (overflows entirely into the next active cycle). Net effect: A
        // fills round 1, B's full hour lands in round 2 as lesson 1.
        $teacherA = Teacher::factory()->create(['hourly_rate' => 20]);
        $teacherB = Teacher::factory()->create(['hourly_rate' => 25]);
        $student = Student::factory()->create([
            'teacher_id' => $teacherA->id,
            'package_number' => 1,
            'package_rate' => 20.00,
            'hour_rate' => 20.00,
        ]);

        $this->submissions->submit($student, [
            'teacher_id' => $teacherA->id,
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-05-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        $bCourse = $this->submissions->submit($student, [
            'teacher_id' => $teacherB->id,
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-05-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $round1 = PaymentCycle::where('student_id', $student->id)
            ->where('round_number', 1)->first();
        $round2 = PaymentCycle::where('student_id', $student->id)
            ->where('round_number', 2)->first();

        $this->assertSame(60, $round1->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $round1->status);

        // Round 2 also exactly fills (B's hour) → also marked awaiting; round 3
        // gets opened automatically as the new active cycle.
        $this->assertSame(60, $round2->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $round2->status);

        $round3 = PaymentCycle::where('student_id', $student->id)
            ->where('round_number', 3)->first();
        $this->assertNotNull($round3);
        $this->assertSame(PaymentCycle::STATUS_ACTIVE, $round3->status);
        $this->assertSame(0, $round3->total_minutes_consumed);

        // B's course landed in round 2 as lesson 1, *not* split into pieces.
        $bAfter = Course::find($bCourse->id);
        $this->assertSame($round2->id, $bAfter->payment_cycle_id);
        $this->assertSame('1', $bAfter->name);
        $this->assertSame(60, $bAfter->n_value_minutes);

        // No orphan rows.
        $this->assertSame(2, Course::where('student_id', $student->id)->count());
    }

    public function test_split_at_boundary_with_two_teachers_writes_audit_for_each_half(): void
    {
        // Package 2h. Teacher A fills 1.5h, Teacher B then submits 1h — that's
        // 0.5h beyond the boundary, so B's course gets split: 30 min in round 1
        // + 30 min in round 2.
        $teacherA = Teacher::factory()->create(['hourly_rate' => 20]);
        $teacherB = Teacher::factory()->create(['hourly_rate' => 25]);
        $student = Student::factory()->create([
            'teacher_id' => $teacherA->id,
            'package_number' => 2,
            'package_rate' => 40.00,
            'hour_rate' => 20.00,
        ]);

        $this->submissions->submit($student, [
            'teacher_id' => $teacherA->id,
            'duration_hours' => 1, 'duration_minutes' => 30,
            'course_date' => '2026-05-01', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);
        $b = $this->submissions->submit($student, [
            'teacher_id' => $teacherB->id,
            'duration_hours' => 1, 'duration_minutes' => 0,
            'course_date' => '2026-05-02', 'class_time' => '10:00',
            'status' => Course::STATUS_PRESENT,
        ]);

        $round1 = PaymentCycle::where('student_id', $student->id)
            ->where('round_number', 1)->first();
        $round2 = PaymentCycle::where('student_id', $student->id)
            ->where('round_number', 2)->first();

        // Round 1 full at 120 min; B's completing half (30min) is in round 1.
        $this->assertSame(120, $round1->total_minutes_consumed);
        $this->assertSame(PaymentCycle::STATUS_AWAITING_PAYMENT, $round1->status);

        // Original B course stays in round 1 (the completing half).
        $bAfter = Course::find($b->id);
        $this->assertSame($round1->id, $bAfter->payment_cycle_id);
        $this->assertSame(30, $bAfter->duration_total_minutes);

        // Round 2 holds the overflow half (30 min).
        $this->assertSame(30, $round2->total_minutes_consumed);
        $overflow = Course::where('payment_cycle_id', $round2->id)->first();
        $this->assertNotNull($overflow);
        $this->assertSame(30, $overflow->duration_total_minutes);
        $this->assertSame(25.00 * 0.5, (float) $overflow->income); // teacher B's rate × 0.5h

        // Audit log: one split_completed and one split_overflow row.
        $this->assertSame(1, \App\Models\CourseAuditLog::where('action', \App\Models\CourseAuditLog::ACTION_SPLIT_COMPLETED)->count());
        $this->assertSame(1, \App\Models\CourseAuditLog::where('action', \App\Models\CourseAuditLog::ACTION_SPLIT_OVERFLOW)->count());
    }
}
