<?php

namespace App\Services;

use App\Repositories\TeacherRepository;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class TeacherService
{
    protected $repository;

    public function __construct(TeacherRepository $repository)
    {
        $this->repository = $repository;
    }

    public function getAllTeachers(array $filters = [])
    {
        return $this->repository->all(['*'], [], $filters);
    }

    public function getPaginatedTeachers($perPage = 15, array $filters = [])
    {
        return $this->repository->paginate($perPage, ['*'], [], $filters);
    }

    public function getTeacherById($id)
    {
        return $this->repository->find($id);
    }

    public function createTeacher(array $data)
    {
        if (isset($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        }
        
        // Handle file uploads if present in the data array (e.g., photo, cv)
        if (isset($data['photo']) && is_file($data['photo'])) {
            $data['photo'] = $data['photo']->store('teachers/photos', 'public');
        }
        
        if (isset($data['cv_url']) && is_file($data['cv_url'])) {
            $data['cv_url'] = $data['cv_url']->store('teachers/cvs', 'public');
        }

        return $this->repository->create($data);
    }

    public function updateTeacher($id, array $data)
    {
        if (isset($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']); // Don't override with null
        }

        // Handle file uploads
        if (isset($data['photo']) && is_file($data['photo'])) {
            $data['photo'] = $data['photo']->store('teachers/photos', 'public');
        }

        if (isset($data['cv_url']) && is_file($data['cv_url'])) {
            $data['cv_url'] = $data['cv_url']->store('teachers/cvs', 'public');
        }

        return $this->repository->update($id, $data);
    }

    public function deleteTeacher($id)
    {
        return $this->repository->delete($id);
    }
}
