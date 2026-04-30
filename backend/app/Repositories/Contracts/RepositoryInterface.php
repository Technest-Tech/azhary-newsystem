<?php

namespace App\Repositories\Contracts;

interface RepositoryInterface
{
    public function all(array $columns = ['*'], array $relations = []);
    public function paginate(int $perPage = 15, array $columns = ['*'], array $relations = []);
    public function find($id, array $columns = ['*'], array $relations = []);
    public function create(array $data);
    public function update($id, array $data);
    public function delete($id);
}
