<?php

namespace App\Repositories;

use App\Models\RecurringCourse;
use App\Repositories\Contracts\RepositoryInterface;

class RecurringCourseRepository implements RepositoryInterface
{
    public function all(array $columns = ['*'], array $relations = [])
    {
        return RecurringCourse::with($relations)->get($columns);
    }

    public function paginate(int $perPage = 15, array $columns = ['*'], array $relations = [])
    {
        return RecurringCourse::with($relations)->paginate($perPage, $columns);
    }

    public function find($id, array $columns = ['*'], array $relations = [])
    {
        return RecurringCourse::with($relations)->findOrFail($id, $columns);
    }

    public function create(array $data)
    {
        return RecurringCourse::create($data);
    }

    public function update($id, array $data)
    {
        $course = $this->find($id);
        $course->update($data);
        return $course;
    }

    public function delete($id)
    {
        return $this->find($id)->delete();
    }
}
