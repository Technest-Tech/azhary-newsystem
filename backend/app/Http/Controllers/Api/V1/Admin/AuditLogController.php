<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\CourseAuditLog;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request)
    {
        $query = CourseAuditLog::query()->latest();

        if ($courseId = $request->query('course_id')) {
            $query->where('course_id', $courseId);
        }
        if ($cycleId = $request->query('payment_cycle_id')) {
            $query->where('payment_cycle_id', $cycleId);
        }
        if ($action = $request->query('action')) {
            $query->where('action', $action);
        }
        if ($actorType = $request->query('actor_type')) {
            $query->where('actor_type', $actorType);
        }
        if ($actorId = $request->query('actor_id')) {
            $query->where('actor_id', $actorId);
        }
        if ($since = $request->query('since')) {
            $query->where('created_at', '>=', $since);
        }

        return response()->json($query->paginate((int) $request->query('per_page', 50)));
    }
}
