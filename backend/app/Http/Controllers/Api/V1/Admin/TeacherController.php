<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Teacher;
use App\Services\TeacherService;
use App\Http\Requests\StoreTeacherRequest;
use App\Http\Requests\UpdateTeacherRequest;
use Illuminate\Http\Request;

class TeacherController extends Controller
{
    public function __construct(protected TeacherService $service) {}

    public function index(Request $request)
    {
        $filters = $request->only(['search', 'status', 'currency']);
        $perPage = (int) $request->get('per_page', 15);

        if ($request->boolean('paginate', true) === false) {
            return response()->json($this->service->getAllTeachers($filters));
        }

        return response()->json($this->service->getPaginatedTeachers($perPage, $filters));
    }

    public function store(StoreTeacherRequest $request)
    {
        $teacher = $this->service->createTeacher($request->validated());
        return response()->json($teacher, 201);
    }

    public function show(Teacher $teacher)
    {
        return response()->json($teacher);
    }

    public function update(UpdateTeacherRequest $request, Teacher $teacher)
    {
        $updated = $this->service->updateTeacher($teacher->id, $request->validated());
        return response()->json($updated);
    }

    public function destroy(Teacher $teacher)
    {
        $teacher->delete();
        return response()->json(null, 204);
    }
}
