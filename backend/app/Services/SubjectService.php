<?php

namespace App\Services;

use App\Repositories\SubjectRepository;

class SubjectService
{
    protected $repository;

    public function __construct(SubjectRepository $repository)
    {
        $this->repository = $repository;
    }

    public function getAllSubjects()
    {
        return $this->repository->all();
    }

    public function getPaginatedSubjects($perPage = 15)
    {
        return $this->repository->paginate($perPage);
    }

    public function getSubjectById($id)
    {
        return $this->repository->find($id);
    }

    public function createSubject(array $data)
    {
        return $this->repository->create($data);
    }

    public function updateSubject($id, array $data)
    {
        return $this->repository->update($id, $data);
    }

    public function deleteSubject($id)
    {
        return $this->repository->delete($id);
    }
}
