<?php

namespace App\Repositories;

use App\Models\Subject;
use App\Repositories\Contracts\RepositoryInterface;

class SubjectRepository implements RepositoryInterface
{
    public function all(array $columns = ['*'], array $relations = [])
    {
        return Subject::with($relations)->get($columns);
    }

    public function paginate(int $perPage = 15, array $columns = ['*'], array $relations = [])
    {
        return Subject::with($relations)->paginate($perPage, $columns);
    }

    public function find($id, array $columns = ['*'], array $relations = [])
    {
        return Subject::with($relations)->findOrFail($id, $columns);
    }

    public function create(array $data)
    {
        return Subject::create($data);
    }

    public function update($id, array $data)
    {
        $subject = $this->find($id);
        $subject->update($data);
        return $subject;
    }

    public function delete($id)
    {
        return $this->find($id)->delete();
    }
}
