<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Concerns\ResolvesActor;
use App\Http\Controllers\Controller;
use App\Http\Requests\EvaluateCourseRequest;
use App\Jobs\SendWhatsAppCourseReport;
use App\Models\Course;
use App\Models\CourseAuditLog;
use App\Models\Evaluation;
use App\Models\RecurringCourse;
use App\Models\Student;
use App\Models\Subject;
use App\Services\Cycle\CourseRecalculationService;
use App\Services\Cycle\CourseSubmissionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    use ResolvesActor;

    public function __construct(
        private readonly CourseSubmissionService $submissions,
        private readonly CourseRecalculationService $recalculator,
    ) {
    }

    public function getSchedule(Request $request)
    {
        $teacherId = Auth::id();
        $perPage = $request->input('per_page', 50);

        $courses = Course::with(['student', 'evaluation', 'paymentCycle'])
            ->where('teacher_id', $teacherId)
            ->orderBy('course_date', 'desc')
            ->orderBy('class_time', 'desc')
            ->paginate($perPage);

        return response()->json($courses);
    }

    public function getStudents(Request $request)
    {
        $teacherId = Auth::id();
        $perPage = $request->input('per_page', 50);

        $students = Student::with(['subject', 'paymentStatus', 'activeCycle'])
            ->where('teacher_id', $teacherId)
            ->paginate($perPage);

        return response()->json($students);
    }

    /**
     * Paginated, filtered list of the authenticated teacher's course sessions.
     * Mirrors the admin index() endpoint but is hard-locked to the caller's
     * teacher_id so a teacher can never see another teacher's data.
     */
    public function getCourses(Request $request)
    {
        $perPage = (int) $request->input('per_page', 25);

        $query = $this->buildFilteredQuery($request)
            ->with(['student', 'evaluation', 'paymentCycle'])
            ->latest('course_date');

        return response()->json($query->paginate($perPage));
    }

    /**
     * Aggregate stats over the same filter set as getCourses(), scoped to the
     * authenticated teacher.
     */
    public function getCoursesStats(Request $request)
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

    private function buildFilteredQuery(Request $request)
    {
        $teacherId = Auth::id();
        $query = Course::query()->where('teacher_id', $teacherId);

        if ($studentId = $request->query('student_id')) {
            $query->where('student_id', $studentId);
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

    /**
     * Edit a course's basic fields. Only allowed on courses owned by the
     * authenticated teacher.
     */
    public function updateCourse(Request $request, $id)
    {
        $teacherId = Auth::id();
        $course = Course::where('id', $id)->where('teacher_id', $teacherId)->firstOrFail();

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

        return response()->json($course->fresh()->load(['student', 'paymentCycle']));
    }

    /**
     * Soft-delete a course owned by the authenticated teacher and recalc the
     * cycle so downstream lessons re-anchor.
     */
    public function deleteCourse(Request $request, $id)
    {
        $teacherId = Auth::id();
        $course = Course::where('id', $id)->where('teacher_id', $teacherId)->firstOrFail();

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

    /**
     * Teacher submits a fresh course session — routes through the cycle
     * pipeline so n_value, splitting, awaiting transitions, and absence
     * notifications are all handled.
     */
    public function storeCourse(Request $request)
    {
        $teacherId = Auth::id();

        $validated = $request->validate([
            'student_id' => 'required|exists:students,id',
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
            'send_whatsapp' => 'boolean',
            'souvenir_image' => 'nullable|file|image|max:5120',
        ]);

        if ($request->hasFile('souvenir_image')) {
            $validated['souvenir_image'] = $request->file('souvenir_image')
                ->store('courses/souvenirs', 'public');
        }

        $sendWhatsapp = (bool) ($validated['send_whatsapp'] ?? false);
        unset($validated['send_whatsapp']);

        // Teacher can only submit for their own students; teacher_id is forced
        // server-side regardless of payload.
        $student = Student::where('id', $validated['student_id'])->firstOrFail();
        $validated['teacher_id'] = $teacherId;

        $course = $this->submissions->submit($student, $validated, $this->actor($request));

        if ($sendWhatsapp && $course->status !== Course::STATUS_ABSENT) {
            SendWhatsAppCourseReport::dispatch($course->fresh());
        }

        return response()->json($course->load(['student', 'paymentCycle']), 201);
    }

    public function submitEvaluation(EvaluateCourseRequest $request, $id)
    {
        $teacherId = Auth::id();

        $course = Course::where('id', $id)
            ->where('teacher_id', $teacherId)
            ->firstOrFail();

        $data = $request->validated();

        if ($request->hasFile('souvenir_image')) {
            $data['souvenir_image'] = $request->file('souvenir_image')->store('courses/souvenirs', 'public');
        }

        $course->update($data);

        $whatsappService = new \App\Services\WhatsAppService();
        $whatsappService->sendEvaluationReport($course);

        return response()->json([
            'message' => 'Evaluation submitted successfully',
            'course' => $course->load(['student', 'evaluation']),
        ]);
    }

    public function getSubjects()
    {
        return response()->json(Subject::orderBy('name')->get());
    }

    public function getEvaluations()
    {
        return response()->json(Evaluation::orderBy('max_percentage', 'desc')->get());
    }

    public function storeRecurring(Request $request, \App\Services\CourseService $courseService)
    {
        $request->merge(['teacher_id' => Auth::id()]);

        $validated = $request->validate([
            'teacher_id' => ['required', 'exists:teachers,id'],
            'student_id' => ['required', 'exists:students,id'],
            'course_type' => ['required', 'string'],
            'class_time' => ['required'],
            'day_of_week' => ['required', 'string', 'in:Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday'],
            'duration_hours' => ['required', 'integer', 'min:0'],
            'duration_minutes' => ['required', 'integer', 'min:0', 'max:59'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date'],
            'recurrence_type' => ['required', 'in:weekly,weeks_count,months_count,endless'],
            'recurrence_value' => ['nullable', 'integer'],
            'is_active' => ['boolean'],
        ]);

        $course = $courseService->createRecurringCourse($validated);
        return response()->json($course, 201);
    }
}
