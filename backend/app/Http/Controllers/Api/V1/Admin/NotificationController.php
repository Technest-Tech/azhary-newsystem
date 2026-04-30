<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Concerns\ResolvesActor;
use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\Services\Cycle\AbsenceApprovalService;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    use ResolvesActor;

    public function __construct(
        private readonly AbsenceApprovalService $absences,
    ) {
    }

    public function index(Request $request)
    {
        $query = Notification::with(['course', 'student', 'teacher'])->latest();

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }
        if ($request->query('unread_only')) {
            $query->where('is_read', false);
        }
        if ($request->query('pending_only')) {
            $query->whereNull('is_approved');
        }

        return response()->json($query->paginate((int) $request->query('per_page', 50)));
    }

    /**
     * Aggregate notification counts for the page header. Cheap, paginator-free.
     */
    public function stats()
    {
        $base = Notification::query();

        $byType = (clone $base)
            ->selectRaw('type, count(*) as total')
            ->groupBy('type')
            ->pluck('total', 'type');

        $pendingAbsences = (clone $base)
            ->where('type', Notification::TYPE_ABSENCE_APPROVAL)
            ->whereNull('is_approved')
            ->count();

        $unread = (clone $base)->where('is_read', false)->count();

        return response()->json([
            'pending_absences' => $pendingAbsences,
            'auto_approvals' => (int) ($byType[Notification::TYPE_AUTO_APPROVAL] ?? 0),
            'package_completions' => (int) ($byType[Notification::TYPE_PACKAGE_COMPLETION] ?? 0)
                + (int) ($byType[Notification::TYPE_PROGRESS_UPDATE] ?? 0),
            'unread' => $unread,
            'total' => (clone $base)->count(),
        ]);
    }

    public function markAsRead(Notification $notification)
    {
        $notification->update(['is_read' => true]);
        return response()->json($notification);
    }

    public function approve(Request $request, Notification $notification)
    {
        $course = $this->absences->approve($notification, actor: $this->actor($request));
        return response()->json([
            'notification' => $notification->fresh(),
            'course' => $course,
        ]);
    }

    public function reject(Request $request, Notification $notification)
    {
        $validated = $request->validate(['reason' => 'nullable|string']);
        $course = $this->absences->reject(
            $notification,
            actor: $this->actor($request),
            reason: $validated['reason'] ?? null,
        );
        return response()->json([
            'notification' => $notification->fresh(),
            'course' => $course,
        ]);
    }

    public function destroy(Notification $notification)
    {
        $notification->delete();
        return response()->json(null, 204);
    }
}
