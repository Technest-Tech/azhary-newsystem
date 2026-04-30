<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use Illuminate\Http\Request;

class LessonController extends Controller
{
    public function index()
    {
        return response()->json(Lesson::with(['student', 'teacher'])->get());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'student_id' => 'required|exists:students,id',
            'teacher_id' => 'required|exists:teachers,id',
            'subject' => 'required|string',
            'description' => 'nullable|string',
            'lesson_date' => 'required|date',
            'duration_minutes' => 'integer',
            'hourly_rate' => 'required|numeric',
            'status' => 'nullable|string',
            'notes' => 'nullable|string'
        ]);

        $duration = $validated['duration_minutes'] ?? 60;
        $validated['total_amount'] = ($duration / 60) * $validated['hourly_rate'];

        $lesson = Lesson::create($validated);
        return response()->json($lesson->load(['student', 'teacher']), 201);
    }

    public function show(Lesson $lesson)
    {
        return response()->json($lesson->load(['student', 'teacher']));
    }

    public function update(Request $request, Lesson $lesson)
    {
        $validated = $request->validate([
            'student_id' => 'sometimes|required|exists:students,id',
            'teacher_id' => 'sometimes|required|exists:teachers,id',
            'subject' => 'sometimes|required|string',
            'description' => 'nullable|string',
            'lesson_date' => 'sometimes|required|date',
            'duration_minutes' => 'integer',
            'hourly_rate' => 'sometimes|required|numeric',
            'status' => 'nullable|string',
            'notes' => 'nullable|string'
        ]);

        if (isset($validated['duration_minutes']) || isset($validated['hourly_rate'])) {
            $duration = $validated['duration_minutes'] ?? $lesson->duration_minutes;
            $rate = $validated['hourly_rate'] ?? $lesson->hourly_rate;
            $validated['total_amount'] = ($duration / 60) * $rate;
        }

        $lesson->update($validated);
        return response()->json($lesson->load(['student', 'teacher']));
    }

    public function destroy(Lesson $lesson)
    {
        $lesson->delete();
        return response()->json(null, 204);
    }
}
