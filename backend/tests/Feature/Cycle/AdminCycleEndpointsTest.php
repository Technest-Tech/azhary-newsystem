<?php

namespace Tests\Feature\Cycle;

use App\Models\Admin;
use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Models\Student;
use App\Models\Teacher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminCycleEndpointsTest extends TestCase
{
    use RefreshDatabase;

    private function authAdmin(): Admin
    {
        $admin = Admin::factory()->create();
        Sanctum::actingAs($admin);
        return $admin;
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

    public function test_store_course_routes_through_cycle_pipeline(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 4);

        $response = $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01',
            'class_time' => '10:00',
            'duration_hours' => 1,
            'duration_minutes' => 30,
            'course_type' => 'Quran',
            'status' => 'Present',
        ]);

        $response->assertCreated();
        $response->assertJsonPath('payment_cycle.round_number', 1);
        $response->assertJsonPath('payment_cycle.total_minutes_consumed', 90);
        $response->assertJsonPath('name', '1');
        $response->assertJsonPath('n_value_minutes', 90);
    }

    public function test_pending_absence_creates_notification_admin_can_approve(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 4);

        $created = $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01',
            'class_time' => '10:00',
            'duration_hours' => 1,
            'duration_minutes' => 0,
            'status' => 'Absent',
        ])->assertCreated()->json();

        $notification = Notification::where('course_id', $created['id'])->first();
        $this->assertNotNull($notification);

        $approveResponse = $this->postJson("/api/v1/admin/notifications/{$notification->id}/approve");
        $approveResponse->assertOk();
        $approveResponse->assertJsonPath('course.admin_status', 'approved');
        $approveResponse->assertJsonPath('course.n_value_minutes', 60);
    }

    public function test_n_value_override_recalculates_downstream(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 10);

        $first = $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'duration_hours' => 1, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated()->json();

        $second = $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'duration_hours' => 1, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated()->json();

        $this->patchJson("/api/v1/admin/courses/{$first['id']}/n-value", [
            'n_value_minutes' => 300,
            'reason' => 'admin correction',
        ])->assertOk();

        $secondAfter = Course::find($second['id']);
        $this->assertSame(360, $secondAfter->n_value_minutes);

        $this->assertDatabaseHas('course_audit_logs', [
            'course_id' => $first['id'],
            'action' => CourseAuditLog::ACTION_N_VALUE_OVERRIDDEN,
        ]);
    }

    public function test_payment_cycle_activate_endpoint_marks_paid(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 2, packageRate: 40.00);

        // Fill the package exactly.
        $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'duration_hours' => 2, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated();

        $awaiting = PaymentCycle::where('student_id', $student->id)
            ->where('status', PaymentCycle::STATUS_AWAITING_PAYMENT)
            ->first();

        $response = $this->postJson("/api/v1/admin/payment-cycles/{$awaiting->id}/activate", [
            'amount' => 40.00,
            'method' => 'cash',
        ]);
        $response->assertOk();
        $response->assertJsonPath('cycle.status', PaymentCycle::STATUS_PAID);
        $response->assertJsonPath('active_cycle.round_number', 2);
    }

    public function test_payment_cycle_rollback_returns_to_awaiting(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 2, packageRate: 40.00);

        $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'duration_hours' => 2, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated();

        $awaiting = PaymentCycle::where('student_id', $student->id)
            ->where('status', PaymentCycle::STATUS_AWAITING_PAYMENT)->first();
        $this->postJson("/api/v1/admin/payment-cycles/{$awaiting->id}/activate", ['amount' => 40.00])->assertOk();

        $rollback = $this->postJson("/api/v1/admin/payment-cycles/{$awaiting->id}/rollback", [
            'reason' => 'admin error',
        ]);
        $rollback->assertOk();
        $rollback->assertJsonPath('status', PaymentCycle::STATUS_AWAITING_PAYMENT);
    }

    public function test_destroy_soft_deletes_and_recalculates(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 10);

        $first = $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'duration_hours' => 1, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated()->json();
        $second = $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-02', 'class_time' => '10:00',
            'duration_hours' => 1, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated()->json();

        $this->deleteJson("/api/v1/admin/courses/{$first['id']}")->assertNoContent();

        $secondAfter = Course::find($second['id']);
        $this->assertSame('1', $secondAfter->name);
        $this->assertSame(60, $secondAfter->n_value_minutes);

        $this->assertSoftDeleted('courses', ['id' => $first['id']]);
    }

    public function test_recovery_dashboard_lists_soft_deleted_courses(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 10);

        $course = $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'duration_hours' => 1, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated()->json();
        $this->deleteJson("/api/v1/admin/courses/{$course['id']}")->assertNoContent();

        $response = $this->getJson('/api/v1/admin/recovery');
        $response->assertOk();
        $this->assertGreaterThanOrEqual(1, count($response->json('soft_deleted_courses')));
    }

    public function test_audit_log_endpoint_filters_by_action(): void
    {
        $this->authAdmin();
        $student = $this->makeStudent(packageNumber: 10);

        $this->postJson('/api/v1/admin/courses', [
            'student_id' => $student->id,
            'course_date' => '2026-01-01', 'class_time' => '10:00',
            'duration_hours' => 1, 'duration_minutes' => 0,
            'status' => 'Present',
        ])->assertCreated();

        $response = $this->getJson('/api/v1/admin/audit-log?action=' . CourseAuditLog::ACTION_CREATED);
        $response->assertOk();
        $this->assertGreaterThanOrEqual(1, count($response->json('data')));
    }
}
