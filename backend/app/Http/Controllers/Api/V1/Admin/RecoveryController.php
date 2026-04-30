<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\WhatsappDelivery;
use Illuminate\Http\Request;

class RecoveryController extends Controller
{
    public function index(Request $request)
    {
        $staleAfterDays = (int) $request->query('stale_after_days', 14);
        $staleCutoff = now()->subDays($staleAfterDays);

        return response()->json([
            'soft_deleted_courses' => Course::onlyTrashed()
                ->with(['teacher', 'student'])
                ->latest('deleted_at')
                ->limit(100)
                ->get(),
            'soft_deleted_students' => Student::onlyTrashed()
                ->latest('deleted_at')
                ->limit(100)
                ->get(),
            'soft_deleted_teachers' => Teacher::onlyTrashed()
                ->latest('deleted_at')
                ->limit(100)
                ->get(),
            'stale_awaiting_cycles' => PaymentCycle::with('student')
                ->whereIn('status', [
                    PaymentCycle::STATUS_AWAITING_PAYMENT,
                    PaymentCycle::STATUS_PARTIAL,
                    PaymentCycle::STATUS_OVERDUE,
                ])
                ->where('completed_at', '<=', $staleCutoff)
                ->orderBy('completed_at')
                ->limit(100)
                ->get(),
            'failed_whatsapp_deliveries' => WhatsappDelivery::with('course')
                ->whereIn('status', [WhatsappDelivery::STATUS_FAILED, WhatsappDelivery::STATUS_GAVE_UP])
                ->latest('last_attempt_at')
                ->limit(100)
                ->get(),
            'pending_notifications' => Notification::with(['course', 'student'])
                ->whereNull('is_approved')
                ->where('created_at', '<=', now()->subHours((int) $request->query('pending_after_hours', 24)))
                ->latest()
                ->limit(100)
                ->get(),
        ]);
    }

    public function restoreStudent(int $id)
    {
        $student = Student::onlyTrashed()->findOrFail($id);
        $student->restore();
        return response()->json($student);
    }

    public function restoreTeacher(int $id)
    {
        $teacher = Teacher::onlyTrashed()->findOrFail($id);
        $teacher->restore();
        return response()->json($teacher);
    }
}
