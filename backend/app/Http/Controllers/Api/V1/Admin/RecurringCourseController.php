<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Concerns\ResolvesActor;
use App\Http\Controllers\Controller;
use App\Models\RecurringCourse;
use App\Services\Cycle\RecurringCourseService;
use Illuminate\Http\Request;

class RecurringCourseController extends Controller
{
    use ResolvesActor;

    public function __construct(
        private readonly RecurringCourseService $generator,
    ) {
    }

    public function index()
    {
        $courses = RecurringCourse::with(['teacher', 'student'])->latest()->paginate(50);
        return response()->json($courses);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'teacher_id' => 'required|exists:teachers,id',
            'student_id' => 'required|exists:students,id',
            'student_name' => 'nullable|string',
            'course_type' => 'required|string',
            'class_time' => 'required',
            'day_of_week' => 'required|in:Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday',
            'duration_hours' => 'required|integer',
            'duration_minutes' => 'required|integer',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date',
            'recurrence_type' => 'required|in:weekly,weeks_count,months_count,endless',
            'recurrence_value' => 'nullable|integer',
            'is_active' => 'boolean',
        ]);

        $course = RecurringCourse::create($validated);
        return response()->json($course, 201);
    }

    public function show(RecurringCourse $recurringCourse)
    {
        return response()->json($recurringCourse->load(['teacher', 'student']));
    }

    public function update(Request $request, RecurringCourse $recurringCourse)
    {
        $validated = $request->validate([
            'teacher_id' => 'required|exists:teachers,id',
            'student_id' => 'required|exists:students,id',
            'student_name' => 'nullable|string',
            'course_type' => 'required|string',
            'class_time' => 'required',
            'day_of_week' => 'required|in:Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday',
            'duration_hours' => 'required|integer',
            'duration_minutes' => 'required|integer',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date',
            'recurrence_type' => 'required|in:weekly,weeks_count,months_count,endless',
            'recurrence_value' => 'nullable|integer',
            'is_active' => 'boolean',
        ]);

        $recurringCourse->update($validated);
        return response()->json($recurringCourse);
    }

    public function destroy(RecurringCourse $recurringCourse)
    {
        $recurringCourse->delete();
        return response()->json(null, 204);
    }

    public function generate(Request $request, RecurringCourse $recurringCourse)
    {
        $result = $this->generator->generate($recurringCourse, dryRun: false, actor: $this->actor($request));
        return response()->json($result);
    }

    public function preview(Request $request, RecurringCourse $recurringCourse)
    {
        $result = $this->generator->generate($recurringCourse, dryRun: true, actor: $this->actor($request));
        return response()->json($result);
    }
}
