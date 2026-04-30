<?php

namespace App\Services;

use App\Repositories\StudentRepository;
use Illuminate\Support\Facades\Hash;

class StudentService
{
    protected $repository;

    public function __construct(StudentRepository $repository)
    {
        $this->repository = $repository;
    }

    public function getAllStudents()
    {
        return $this->repository->all(['*'], ['teacher', 'subject', 'paymentStatus']);
    }

    public function getPaginatedStudents($perPage = 15)
    {
        return $this->repository->paginate($perPage, ['*'], ['teacher', 'subject', 'paymentStatus']);
    }

    public function getStudentById($id)
    {
        return $this->repository->find($id, ['*'], ['teacher', 'subject', 'paymentStatus']);
    }

    public function createStudent(array $data)
    {
        if (isset($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        }
        
        // Calculate package rate if not explicitly provided but components are
        if (!isset($data['package_rate']) && isset($data['package_number']) && isset($data['hour_rate'])) {
            $data['package_rate'] = $data['package_number'] * $data['hour_rate'];
        }

        return $this->repository->create($data);
    }

    public function updateStudent($id, array $data)
    {
        if (isset($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']);
        }

        // Recalculate package rate if dependencies changed
        $student = $this->repository->find($id);
        
        $packageNumber = $data['package_number'] ?? $student->package_number;
        $hourRate = $data['hour_rate'] ?? $student->hour_rate;
        
        if (!isset($data['package_rate']) && (isset($data['package_number']) || isset($data['hour_rate']))) {
            $data['package_rate'] = $packageNumber * $hourRate;
        }

        return $this->repository->update($id, $data);
    }

    public function deleteStudent($id)
    {
        return $this->repository->delete($id);
    }
}
