<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Student;
use Carbon\Carbon;
use Illuminate\Http\Request;

class StudentController extends Controller
{
    public function index(Request $request)
    {
        $query = Student::with(['teacher', 'paymentStatus', 'subject'])
            ->withMax(['courses as last_present_date' => fn ($q) => $q->where('status', 'Present')], 'course_date')
            ->withCount(['courses as courses_taken' => fn ($q) => $q->where('status', 'Present')]);

        if ($search = $request->get('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($teacherId = $request->get('teacher_id')) {
            $query->where('teacher_id', $teacherId);
        }

        if ($subjectId = $request->get('subject_id')) {
            $query->where('subject_id', $subjectId);
        }

        if ($paymentStatusId = $request->get('payment_status_id')) {
            $query->where('payment_status_id', $paymentStatusId);
        }

        if ($activityStatus = $request->get('activity_status')) {
            $this->applyActivityStatusFilter($query, $activityStatus);
        }

        $perPage = min((int) $request->get('per_page', 15), 100);
        $paginated = $query->latest()->paginate($perPage);

        $paginated->getCollection()->transform(function ($student) {
            $student->activity_status = $this->activityStatus($student);
            $student->remaining_lessons = max(0, ($student->package_number ?? 0) - ($student->courses_taken ?? 0));
            return $student;
        });

        return response()->json(array_merge($paginated->toArray(), ['stats' => $this->computeStats()]));
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name'              => 'required|string|max:255',
            'email'             => 'required|email|unique:students',
            'phone'             => 'nullable|string|max:20',
            'date_of_birth'     => 'nullable|date',
            'section'           => 'nullable|string|max:10',
            'package_number'    => 'nullable|integer|min:0',
            'hour_rate'         => 'nullable|numeric|min:0',
            'package_rate'      => 'nullable|numeric|min:0',
            'teacher_rate'      => 'nullable|numeric|min:0',
            'teacher_id'        => 'nullable|exists:teachers,id',
            'subject_id'        => 'nullable|exists:subjects,id',
            'payment_status_id' => 'nullable|exists:payment_statuses,id',
            'password'          => 'nullable|string|min:6',
        ]);

        if (!empty($validated['password'])) {
            $validated['password'] = bcrypt($validated['password']);
        } else {
            unset($validated['password']);
        }
        $student = Student::create($validated);

        return response()->json($student->load(['teacher', 'paymentStatus', 'subject']), 201);
    }

    public function show(Student $student)
    {
        $student->load(['teacher', 'paymentStatus', 'subject']);
        $student->last_present_date = $student->courses()->where('status', 'Present')->max('course_date');
        $student->courses_taken = $student->courses()->where('status', 'Present')->count();
        $student->activity_status = $this->activityStatus($student);
        $student->remaining_lessons = max(0, ($student->package_number ?? 0) - ($student->courses_taken ?? 0));

        return response()->json($student);
    }

    public function update(Request $request, Student $student)
    {
        $validated = $request->validate([
            'name'              => 'sometimes|required|string|max:255',
            'email'             => 'sometimes|required|email|unique:students,email,' . $student->id,
            'phone'             => 'nullable|string|max:20',
            'date_of_birth'     => 'nullable|date',
            'section'           => 'nullable|string|max:10',
            'package_number'    => 'nullable|integer|min:0',
            'hour_rate'         => 'nullable|numeric|min:0',
            'package_rate'      => 'nullable|numeric|min:0',
            'teacher_rate'      => 'nullable|numeric|min:0',
            'teacher_id'        => 'nullable|exists:teachers,id',
            'subject_id'        => 'nullable|exists:subjects,id',
            'payment_status_id' => 'nullable|exists:payment_statuses,id',
            'password'          => 'nullable|string|min:6',
        ]);

        if (!empty($validated['password'])) {
            $validated['password'] = bcrypt($validated['password']);
        } else {
            unset($validated['password']);
        }

        $student->update($validated);

        return response()->json($student->load(['teacher', 'paymentStatus', 'subject']));
    }

    public function destroy(Student $student)
    {
        $student->delete();
        return response()->json(null, 204);
    }

    private function activityStatus($student): string
    {
        if ($student->paymentStatus && $student->paymentStatus->name === 'ARRÊTÉ') {
            return 'Archived';
        }
        if (! $student->last_present_date) {
            return 'Suspended';
        }
        $days = Carbon::now()->diffInDays($student->last_present_date);
        if ($days <= 30) return 'Active';
        if ($days <= 60) return 'Inactive';
        return 'Suspended';
    }

    private function applyActivityStatusFilter($query, string $status): void
    {
        $now = Carbon::now();
        match ($status) {
            'Active' => $query->whereHas('courses', fn ($q) =>
                $q->where('status', 'Present')->where('course_date', '>=', $now->copy()->subDays(30))
            ),
            'Inactive' => $query->whereHas('courses', fn ($q) =>
                $q->where('status', 'Present')
                  ->where('course_date', '>=', $now->copy()->subDays(60))
                  ->where('course_date', '<', $now->copy()->subDays(30))
            )->whereDoesntHave('courses', fn ($q) =>
                $q->where('status', 'Present')->where('course_date', '>=', $now->copy()->subDays(30))
            ),
            'Suspended' => $query->whereDoesntHave('courses', fn ($q) =>
                $q->where('status', 'Present')->where('course_date', '>=', $now->copy()->subDays(60))
            )->whereDoesntHave('paymentStatus', fn ($q) => $q->where('name', 'ARRÊTÉ')),
            'Archived' => $query->whereHas('paymentStatus', fn ($q) => $q->where('name', 'ARRÊTÉ')),
            default => null,
        };
    }

    private function computeStats(): array
    {
        $now = Carbon::now();
        $total = Student::count();

        $active = Student::whereHas('courses', fn ($q) =>
            $q->where('status', 'Present')->where('course_date', '>=', $now->copy()->subDays(30))
        )->count();

        $inactive = Student::whereHas('courses', fn ($q) =>
            $q->where('status', 'Present')
              ->where('course_date', '>=', $now->copy()->subDays(60))
              ->where('course_date', '<', $now->copy()->subDays(30))
        )->whereDoesntHave('courses', fn ($q) =>
            $q->where('status', 'Present')->where('course_date', '>=', $now->copy()->subDays(30))
        )->count();

        $archived = Student::whereHas('paymentStatus', fn ($q) => $q->where('name', 'ARRÊTÉ'))->count();
        $suspended = max(0, $total - $active - $inactive - $archived);

        return compact('total', 'active', 'inactive', 'suspended', 'archived');
    }
}
