<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Teacher;
use Illuminate\Http\Request;

class TeacherController extends Controller
{
    public function index()
    {
        return response()->json(Teacher::all());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:teachers',
            'phone_number' => 'nullable|string',
            'specialization' => 'nullable|string',
            'hourly_rate' => 'nullable|numeric',
            'status' => 'nullable|string',
            'join_date' => 'nullable|date',
            'remarks' => 'nullable|string'
        ]);

        $teacher = Teacher::create($validated);
        return response()->json($teacher, 201);
    }

    public function show(Teacher $teacher)
    {
        return response()->json($teacher);
    }

    public function update(Request $request, Teacher $teacher)
    {
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|email|unique:teachers,email,' . $teacher->id,
            'phone_number' => 'nullable|string',
            'specialization' => 'nullable|string',
            'hourly_rate' => 'nullable|numeric',
            'status' => 'nullable|string',
            'join_date' => 'nullable|date',
            'remarks' => 'nullable|string'
        ]);

        $teacher->update($validated);
        return response()->json($teacher);
    }

    public function destroy(Teacher $teacher)
    {
        $teacher->delete();
        return response()->json(null, 204);
    }
}
