<?php

namespace Tests\Feature\Cycle;

use App\Models\Course;
use App\Models\PaymentCycle;
use App\Models\RecurringCourse;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\WaitingList;
use App\Services\Cycle\AbsenceApprovalService;
use App\Services\Cycle\CourseRecalculationService;
use App\Services\Cycle\CourseSplitService;
use App\Services\Cycle\CourseSubmissionService;
use App\Services\Cycle\PackageCycleService;
use App\Services\Cycle\RecurringCourseService;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RecurringAndTeacherTest extends TestCase
{
    use RefreshDatabase;

    private RecurringCourseService $recurring;
    private PackageCycleService $cycles;

    protected function setUp(): void
    {
        parent::setUp();

        $recalculator = new CourseRecalculationService();
        $notifications = new NotificationService();
        $splitter = new CourseSplitService($recalculator, $notifications);
        $this->cycles = new PackageCycleService($recalculator, $splitter, $notifications);
        $absences = new AbsenceApprovalService($recalculator, $splitter, $this->cycles, $notifications);
        $submissions = new CourseSubmissionService(
            $this->cycles,
            $recalculator,
            $splitter,
            $absences,
            $notifications,
        );
        $this->recurring = new RecurringCourseService($submissions, $this->cycles);
    }

    private function makeStudent(int $packageNumber = 4, float $packageRate = 80.00): Student
    {
        $teacher = Teacher::factory()->create(['hourly_rate' => 20.00]);
        return Student::factory()->create([
            'teacher_id' => $teacher->id,
            'package_number' => $packageNumber,
            'package_rate' => $packageRate,
            'hour_rate' => 20.00,
        ]);
    }

    public function test_recurring_generation_creates_courses_within_package(): void
    {
        $student = $this->makeStudent(packageNumber: 10);
        $template = RecurringCourse::create([
            'teacher_id' => $student->teacher_id,
            'student_id' => $student->id,
            'student_name' => $student->name,
            'course_type' => 'Quran',
            'class_time' => '10:00',
            'day_of_week' => 'Monday',
            'duration_hours' => 1,
            'duration_minutes' => 0,
            'start_date' => '2026-01-05', // Monday
            'end_date' => '2026-01-26',   // 4 Mondays inclusive
            'recurrence_type' => 'weekly',
            'is_active' => true,
        ]);

        $result = $this->recurring->generate($template);

        $this->assertCount(4, $result['created_courses']);
        $this->assertCount(0, $result['created_waiting_list']);

        $cycle = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(240, $cycle->total_minutes_consumed);
    }

    public function test_recurring_generation_overflows_into_waiting_list(): void
    {
        $student = $this->makeStudent(packageNumber: 2); // 120 min limit

        $template = RecurringCourse::create([
            'teacher_id' => $student->teacher_id,
            'student_id' => $student->id,
            'student_name' => $student->name,
            'course_type' => 'Quran',
            'class_time' => '10:00',
            'day_of_week' => 'Monday',
            'duration_hours' => 1,
            'duration_minutes' => 0,
            'start_date' => '2026-01-05',
            'end_date' => '2026-01-26',
            'recurrence_type' => 'weekly',
            'is_active' => true,
        ]);

        $result = $this->recurring->generate($template);

        // First 2 fit in package (round 1 -> awaiting at 120 min). Remaining 2
        // park in the waiting list.
        $this->assertCount(2, $result['created_courses']);
        $this->assertCount(2, $result['created_waiting_list']);

        $this->assertSame(2, WaitingList::where('student_id', $student->id)->count());
    }

    public function test_recurring_generation_is_idempotent(): void
    {
        $student = $this->makeStudent(packageNumber: 10);
        $template = RecurringCourse::create([
            'teacher_id' => $student->teacher_id,
            'student_id' => $student->id,
            'student_name' => $student->name,
            'course_type' => 'Quran',
            'class_time' => '10:00',
            'day_of_week' => 'Monday',
            'duration_hours' => 1,
            'duration_minutes' => 0,
            'start_date' => '2026-01-05',
            'end_date' => '2026-01-19',
            'recurrence_type' => 'weekly',
            'is_active' => true,
        ]);

        $first = $this->recurring->generate($template);
        $second = $this->recurring->generate($template);

        $this->assertCount(3, $first['created_courses']);
        $this->assertCount(0, $second['created_courses']);
        $this->assertSame(3, $second['skipped_existing']);
    }

    public function test_dry_run_does_not_persist_anything(): void
    {
        $student = $this->makeStudent(packageNumber: 10);
        $template = RecurringCourse::create([
            'teacher_id' => $student->teacher_id,
            'student_id' => $student->id,
            'student_name' => $student->name,
            'course_type' => 'Quran',
            'class_time' => '10:00',
            'day_of_week' => 'Monday',
            'duration_hours' => 1,
            'duration_minutes' => 0,
            'start_date' => '2026-01-05',
            'end_date' => '2026-01-19',
            'recurrence_type' => 'weekly',
            'is_active' => true,
        ]);

        $result = $this->recurring->generate($template, dryRun: true);

        $this->assertCount(3, $result['created_courses']);
        $this->assertSame(0, Course::where('student_id', $student->id)->count());
        $this->assertSame(0, WaitingList::where('student_id', $student->id)->count());
    }

    public function test_payment_activation_promotes_waiting_list_into_active_cycle(): void
    {
        $student = $this->makeStudent(packageNumber: 2, packageRate: 40.00);

        $template = RecurringCourse::create([
            'teacher_id' => $student->teacher_id,
            'student_id' => $student->id,
            'student_name' => $student->name,
            'course_type' => 'Quran',
            'class_time' => '10:00',
            'day_of_week' => 'Monday',
            'duration_hours' => 1,
            'duration_minutes' => 0,
            'start_date' => '2026-01-05',
            'end_date' => '2026-01-26',
            'recurrence_type' => 'weekly',
            'is_active' => true,
        ]);
        $this->recurring->generate($template);

        $this->assertSame(2, WaitingList::where('student_id', $student->id)->count());

        $awaiting = $this->cycles->awaitingPaymentCycle($student);
        $this->cycles->activatePayment($awaiting, amount: 40.00);

        $this->assertSame(0, WaitingList::where('student_id', $student->id)->count());
        $active = $this->cycles->currentActiveCycle($student)->fresh();
        $this->assertSame(120, $active->total_minutes_consumed);
    }

    public function test_teacher_endpoint_submits_course_for_own_student_only(): void
    {
        $student = $this->makeStudent(packageNumber: 4);
        $teacher = Teacher::find($student->teacher_id);
        Sanctum::actingAs($teacher);

        $response = $this->postJson('/api/v1/teacher/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01',
            'class_time' => '10:00',
            'duration_hours' => 1,
            'duration_minutes' => 0,
            'status' => 'Present',
        ]);

        $response->assertCreated();
        $response->assertJsonPath('teacher_id', $teacher->id);
        $response->assertJsonPath('n_value_minutes', 60);
        $response->assertJsonPath('payment_cycle.round_number', 1);
    }
}
