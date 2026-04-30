<?php

namespace App\Repositories;

use App\Models\Course;
use App\Repositories\Contracts\RepositoryInterface;

class CourseRepository implements RepositoryInterface
{
    public function all(array $columns = ['*'], array $relations = [])
    {
        return Course::with($relations)->get($columns);
    }

    public function paginate(int $perPage = 15, array $columns = ['*'], array $relations = [])
    {
        return Course::with($relations)->paginate($perPage, $columns);
    }

    public function find($id, array $columns = ['*'], array $relations = [])
    {
        return Course::with($relations)->findOrFail($id, $columns);
    }

    public function create(array $data)
    {
        return Course::create($data);
    }

    public function update($id, array $data)
    {
        $course = $this->find($id);
        $course->update($data);
        return $course;
    }

    public function delete($id)
    {
        $course = $this->find($id);
        $course->deleted_by_id = auth()->id();
        $course->deleted_by_type = get_class(auth()->user());
        $course->save();
        
        return $course->delete();
    }
}
