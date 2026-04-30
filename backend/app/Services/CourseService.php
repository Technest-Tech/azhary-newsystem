<?php

namespace App\Services;

use App\Repositories\CourseRepository;
use App\Repositories\RecurringCourseRepository;
use App\Models\Student;
use App\Models\Teacher;

class CourseService
{
    protected $repository;
    protected $recurringRepository;

    public function __construct(CourseRepository $repository, RecurringCourseRepository $recurringRepository)
    {
        $this->repository = $repository;
        $this->recurringRepository = $recurringRepository;
    }

    public function getAllCourses()
    {
        return $this->repository->all(['*'], ['teacher', 'student', 'evaluation']);
    }

    public function getPaginatedCourses($perPage = 15)
    {
        return $this->repository->paginate($perPage, ['*'], ['teacher', 'student', 'evaluation']);
    }

    public function getCourseById($id)
    {
        return $this->repository->find($id, ['*'], ['teacher', 'student', 'evaluation']);
    }

    public function createCourse(array $data)
    {
        // Compute total_hours
        $data['total_hours'] = ($data['duration_hours'] ?? 0) + (($data['duration_minutes'] ?? 0) / 60);

        // Fetch related entities for snapshot data
        if (isset($data['student_id'])) {
            $student = Student::find($data['student_id']);
            if ($student) {
                $data['student_name'] = $student->name;
                
                // Calculate income
                $rateToUse = $student->teacher_rate ?? $student->teacher?->hourly_rate ?? 0;
                $data['income'] = $data['total_hours'] * $rateToUse;
            }
        }

        return $this->repository->create($data);
    }

    public function updateCourse($id, array $data)
    {
        // Recompute if duration changes
        if (isset($data['duration_hours']) || isset($data['duration_minutes'])) {
            $course = $this->repository->find($id);
            $hours = isset($data['duration_hours']) ? $data['duration_hours'] : $course->duration_hours;
            $mins = isset($data['duration_minutes']) ? $data['duration_minutes'] : $course->duration_minutes;
            
            $data['total_hours'] = $hours + ($mins / 60);
        }

        return $this->repository->update($id, $data);
    }

    public function deleteCourse($id)
    {
        return $this->repository->delete($id);
    }

    // --- Recurring Courses ---

    public function getAllRecurringCourses()
    {
        return $this->recurringRepository->all(['*'], ['teacher', 'student', 'subject']);
    }

    public function createRecurringCourse(array $data)
    {
        return $this->recurringRepository->create($data);
    }

    public function updateRecurringCourse($id, array $data)
    {
        return $this->recurringRepository->update($id, $data);
    }

    public function deleteRecurringCourse($id)
    {
        return $this->recurringRepository->delete($id);
    }
}
