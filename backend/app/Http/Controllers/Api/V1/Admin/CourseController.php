<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Concerns\ResolvesActor;
use App\Http\Controllers\Controller;
use App\Jobs\SendWhatsAppCourseReport;
use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\Student;
use App\Services\Cycle\AbsenceApprovalService;
use App\Services\Cycle\CourseRecalculationService;
use App\Services\Cycle\CourseSubmissionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CourseController extends Controller
{
    use ResolvesActor;

    public function __construct(
        private readonly CourseSubmissionService $submissions,
        private readonly CourseRecalculationService $recalculator,
        private readonly AbsenceApprovalService $absences,
    ) {
    }

    /**
     * Aggregate course stats — total count, income, hours, plus this-month
     * income. Honors every filter that index() honors so the cards on the
     * courses page reflect the active filter set.
     */
    public function stats(Request $request)
    {
        $base = $this->buildFilteredQuery($request);

        $totalCourses = (clone $base)->count();
        $totalIncome = (float) (clone $base)->sum('income');
        $totalMinutes = (int) (clone $base)->sum('duration_total_minutes');
        $totalHours = round($totalMinutes / 60, 2);

        $monthIncome = (float) (clone $base)
            ->whereYear('course_date', now()->year)
            ->whereMonth('course_date', now()->month)
            ->sum('income');

        $presentCount = (clone $base)->where('status', Course::STATUS_PRESENT)->count();
        $absentCount = (clone $base)->where('status', Course::STATUS_ABSENT)->count();
        $freeCount = (clone $base)->where('status', Course::STATUS_FREE)->count();
        $pendingCount = (clone $base)->where('admin_status', Course::ADMIN_STATUS_PENDING)->count();

        $avgIncome = $totalCourses > 0 ? round($totalIncome / $totalCourses, 2) : 0.0;

        return response()->json([
            'total_courses' => $totalCourses,
            'total_income' => $totalIncome,
            'total_hours' => $totalHours,
            'total_minutes' => $totalMinutes,
            'avg_income_per_course' => $avgIncome,
            'current_month_income' => $monthIncome,
            'current_month_label' => now()->translatedFormat('F Y'),
            'present_count' => $presentCount,
            'absent_count' => $absentCount,
            'free_count' => $freeCount,
            'pending_count' => $pendingCount,
        ]);
    }

    public function index(Request $request)
    {
        $query = $this->buildFilteredQuery($request)
            ->with(['teacher', 'student', 'evaluation', 'paymentCycle'])
            ->latest('course_date');

        return response()->json($query->paginate((int) $request->query('per_page', 50)));
    }

    /**
     * Apply every supported filter from the request to a fresh Course query
     * so index() and stats() agree on what's "in scope".
     */
    private function buildFilteredQuery(Request $request)
    {
        $query = Course::query();

        if ($studentId = $request->query('student_id')) {
            $query->where('student_id', $studentId);
        }
        if ($teacherId = $request->query('teacher_id')) {
            $query->where('teacher_id', $teacherId);
        }
        if ($cycleId = $request->query('payment_cycle_id')) {
            $query->where('payment_cycle_id', $cycleId);
        }
        if ($adminStatus = $request->query('admin_status')) {
            $query->where('admin_status', $adminStatus);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $term = '%' . $search . '%';
                $q->where('student_name', 'like', $term)
                    ->orWhere('course_type', 'like', $term)
                    ->orWhere('name', 'like', $term)
                    ->orWhere('homework', 'like', $term)
                    ->orWhere('content', 'like', $term)
                    ->orWhere('notes', 'like', $term);
            });
        }

        if ($month = $request->query('month')) {
            if (preg_match('/^(\d{4})-(\d{1,2})$/', (string) $month, $m)) {
                $query->whereYear('course_date', $m[1])->whereMonth('course_date', $m[2]);
            } else {
                $query->whereMonth('course_date', (int) $month);
            }
        }
        if ($year = $request->query('year')) {
            $query->whereYear('course_date', (int) $year);
        }

        if ($from = $request->query('date_from')) {
            $query->whereDate('course_date', '>=', $from);
        }
        if ($to = $request->query('date_to')) {
            $query->whereDate('course_date', '<=', $to);
        }

        return $query;
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'student_id' => 'required|exists:students,id',
            'teacher_id' => 'nullable|exists:teachers,id',
            'course_date' => 'required|date',
            'class_time' => 'nullable',
            'duration_hours' => 'required|integer|min:0',
            'duration_minutes' => 'required|integer|min:0|max:59',
            'course_type' => 'nullable|string',
            'status' => 'required|in:Present,Absent,Late,Free',
            'homework' => 'nullable|string',
            'evaluation_id' => 'nullable|exists:evaluations,id',
            'content' => 'nullable|string',
            'notes' => 'nullable|string',
            'is_recurring' => 'boolean',
            'send_whatsapp' => 'boolean',
            'souvenir_image' => 'nullable|file|image|max:5120',
        ]);

        if ($request->hasFile('souvenir_image')) {
            $validated['souvenir_image'] = $request->file('souvenir_image')
                ->store('courses/souvenirs', 'public');
        }

        $sendWhatsapp = (bool) ($validated['send_whatsapp'] ?? false);
        unset($validated['send_whatsapp']);

        $student = Student::findOrFail($validated['student_id']);
        $course = $this->submissions->submit($student, $validated, $this->actor($request));

        // Fire-and-forget WhatsApp report (queued when a queue is configured).
        if ($sendWhatsapp && $course->status !== Course::STATUS_ABSENT) {
            SendWhatsAppCourseReport::dispatch($course->fresh());
        }

        return response()->json($course->load(['teacher', 'student', 'paymentCycle']), 201);
    }

    public function sendReport(Request $request, Course $course)
    {
        SendWhatsAppCourseReport::dispatch($course);
        return response()->json(['queued' => true]);
    }

    public function show(Course $course)
    {
        return response()->json($course->load(['teacher', 'student', 'evaluation', 'paymentCycle']));
    }

    public function update(Request $request, Course $course)
    {
        $validated = $request->validate([
            'class_time' => 'nullable',
            'course_date' => 'sometimes|date',
            'duration_hours' => 'sometimes|integer|min:0',
            'duration_minutes' => 'sometimes|integer|min:0|max:59',
            'course_type' => 'sometimes|string',
            'homework' => 'nullable|string',
            'evaluation_id' => 'nullable|exists:evaluations,id',
            'content' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        DB::transaction(function () use ($course, $validated, $request) {
            $before = $course->getOriginal();

            if (isset($validated['duration_hours']) || isset($validated['duration_minutes'])) {
                $hours = (int) ($validated['duration_hours'] ?? $course->duration_hours);
                $minutes = (int) ($validated['duration_minutes'] ?? $course->duration_minutes);
                $validated['duration_total_minutes'] = ($hours * 60) + $minutes;
            }

            $course->fill($validated)->save();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $course->payment_cycle_id,
                'actor_type' => $this->actor($request)['type'] ?? null,
                'actor_id' => $this->actor($request)['id'] ?? null,
                'action' => CourseAuditLog::ACTION_UPDATED,
                'before' => $before,
                'after' => $course->fresh()->toArray(),
            ]);

            if ($course->payment_cycle_id) {
                $this->recalculator->recalculate($course->paymentCycle);
            }
        });

        return response()->json($course->fresh()->load(['teacher', 'student', 'paymentCycle']));
    }

    public function destroy(Request $request, Course $course)
    {
        DB::transaction(function () use ($course, $request) {
            $cycle = $course->paymentCycle;
            $actor = $this->actor($request);

            $course->deleted_by_type = $actor['type'] ?? null;
            $course->deleted_by_id = $actor['id'] ?? null;
            $course->save();
            $course->delete();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $cycle?->id,
                'actor_type' => $actor['type'] ?? null,
                'actor_id' => $actor['id'] ?? null,
                'action' => CourseAuditLog::ACTION_DELETED,
                'before' => $course->getOriginal(),
                'after' => null,
            ]);

            if ($cycle) {
                $this->recalculator->recalculate($cycle);
            }
        });

        return response()->json(null, 204);
    }

    public function restore(Request $request, int $id)
    {
        $course = Course::withTrashed()->findOrFail($id);

        DB::transaction(function () use ($course, $request) {
            $course->restore();
            $course->deleted_by_type = null;
            $course->deleted_by_id = null;
            $course->save();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $course->payment_cycle_id,
                'actor_type' => $this->actor($request)['type'] ?? null,
                'actor_id' => $this->actor($request)['id'] ?? null,
                'action' => CourseAuditLog::ACTION_RESTORED,
                'before' => null,
                'after' => $course->fresh()->toArray(),
            ]);

            if ($course->payment_cycle_id) {
                $this->recalculator->recalculate($course->paymentCycle);
            }
        });

        return response()->json($course->fresh()->load(['teacher', 'student', 'paymentCycle']));
    }

    public function overrideNValue(Request $request, Course $course)
    {
        $validated = $request->validate([
            'n_value_minutes' => 'required|integer|min:0',
            'reason' => 'required|string',
        ]);

        DB::transaction(function () use ($course, $validated, $request) {
            $before = $course->only(['n_value_minutes', 'is_manual_n_value']);
            $course->n_value_minutes = $validated['n_value_minutes'];
            $course->is_manual_n_value = true;
            $course->save();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $course->payment_cycle_id,
                'actor_type' => $this->actor($request)['type'] ?? null,
                'actor_id' => $this->actor($request)['id'] ?? null,
                'action' => CourseAuditLog::ACTION_N_VALUE_OVERRIDDEN,
                'before' => $before,
                'after' => $course->fresh()->only(['n_value_minutes', 'is_manual_n_value']),
                'reason' => $validated['reason'],
            ]);

            if ($course->payment_cycle_id) {
                $this->recalculator->recalculate($course->paymentCycle);
            }
        });

        return response()->json($course->fresh());
    }

    public function moveCycle(Request $request, Course $course)
    {
        $validated = $request->validate([
            'target_payment_cycle_id' => 'required|exists:payment_cycles,id',
            'reason' => 'required|string',
        ]);

        DB::transaction(function () use ($course, $validated, $request) {
            $oldCycleId = $course->payment_cycle_id;
            $before = $course->only(['payment_cycle_id', 'name', 'n_value_minutes']);

            $course->payment_cycle_id = $validated['target_payment_cycle_id'];
            $course->is_manual_n_value = false;
            $course->save();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $course->payment_cycle_id,
                'actor_type' => $this->actor($request)['type'] ?? null,
                'actor_id' => $this->actor($request)['id'] ?? null,
                'action' => CourseAuditLog::ACTION_MOVED_CYCLE,
                'before' => $before,
                'after' => $course->fresh()->only(['payment_cycle_id', 'name', 'n_value_minutes']),
                'reason' => $validated['reason'],
            ]);

            // Force-recalculate both cycles: the move is an explicit admin override
            // that must update totals even when the target cycle is awaiting/partial/overdue.
            if ($oldCycleId) {
                $this->recalculator->recalculate(\App\Models\PaymentCycle::find($oldCycleId), force: true);
            }
            $this->recalculator->recalculate($course->paymentCycle, force: true);
        });

        return response()->json($course->fresh()->load('paymentCycle'));
    }

    public function revertApproval(Request $request, Course $course)
    {
        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        $reverted = $this->absences->revertApproval(
            $course,
            actor: $this->actor($request),
            reason: $validated['reason'],
        );

        return response()->json($reverted);
    }

    public function auditLog(Course $course)
    {
        return response()->json(
            CourseAuditLog::where('course_id', $course->id)
                ->orderByDesc('created_at')
                ->paginate(50)
        );
    }

    public function overrideLessonName(Request $request, Course $course)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:32',
            'reason' => 'required|string',
        ]);

        DB::transaction(function () use ($course, $validated, $request) {
            $before = $course->only(['name']);
            $course->name = $validated['name'];
            $course->save();

            CourseAuditLog::create([
                'course_id' => $course->id,
                'payment_cycle_id' => $course->payment_cycle_id,
                'actor_type' => $this->actor($request)['type'] ?? null,
                'actor_id' => $this->actor($request)['id'] ?? null,
                'action' => CourseAuditLog::ACTION_LESSON_NAME_OVERRIDDEN,
                'before' => $before,
                'after' => $course->fresh()->only(['name']),
                'reason' => $validated['reason'],
            ]);
        });

        return response()->json($course->fresh());
    }
}
