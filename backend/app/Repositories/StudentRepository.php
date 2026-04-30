<?php

namespace App\Repositories;

use App\Models\Student;
use App\Repositories\Contracts\RepositoryInterface;

class StudentRepository implements RepositoryInterface
{
    public function all(array $columns = ['*'], array $relations = [])
    {
        return Student::with($relations)->get($columns);
    }

    public function paginate(int $perPage = 15, array $columns = ['*'], array $relations = [])
    {
        return Student::with($relations)->paginate($perPage, $columns);
    }

    public function find($id, array $columns = ['*'], array $relations = [])
    {
        return Student::with($relations)->findOrFail($id, $columns);
    }

    public function create(array $data)
    {
        return Student::create($data);
    }

    public function update($id, array $data)
    {
        $student = $this->find($id);
        $student->update($data);
        return $student;
    }

    public function delete($id)
    {
        $student = $this->find($id);
        $student->deleted_by_id = auth()->id();
        $student->deleted_by_type = get_class(auth()->user());
        $student->save();
        
        return $student->delete();
    }
}
