<?php

namespace App\Repositories;

use App\Models\Teacher;
use App\Repositories\Contracts\RepositoryInterface;

class TeacherRepository implements RepositoryInterface
{
    private function applyFilters($query, array $filters)
    {
        if (!empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if (isset($filters['status']) && $filters['status'] !== '') {
            $query->where('is_active', $filters['status'] === 'active' ? 1 : 0);
        }
        
        if (!empty($filters['currency'])) {
            $query->where('currency', $filters['currency']);
        }

        return $query;
    }

    public function all(array $columns = ['*'], array $relations = [], array $filters = [])
    {
        $query = Teacher::with($relations);
        $query = $this->applyFilters($query, $filters);
        return $query->get($columns);
    }

    public function paginate(int $perPage = 15, array $columns = ['*'], array $relations = [], array $filters = [])
    {
        $query = Teacher::with($relations);
        $query = $this->applyFilters($query, $filters);
        return $query->paginate($perPage, $columns);
    }

    public function find($id, array $columns = ['*'], array $relations = [])
    {
        return Teacher::with($relations)->findOrFail($id, $columns);
    }

    public function create(array $data)
    {
        return Teacher::create($data);
    }

    public function update($id, array $data)
    {
        $teacher = $this->find($id);
        $teacher->update($data);
        return $teacher;
    }

    public function delete($id)
    {
        $teacher = $this->find($id);
        $teacher->deleted_by_id = auth()->id();
        $teacher->deleted_by_type = get_class(auth()->user());
        $teacher->save();
        
        return $teacher->delete();
    }
}
