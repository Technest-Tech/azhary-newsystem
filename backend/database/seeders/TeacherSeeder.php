<?php

namespace Database\Seeders;

use App\Models\Teacher;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class TeacherSeeder extends Seeder
{
    public function run(): void
    {
        Teacher::create([
            'name' => 'Ahmed Omar',
            'email' => 'teacher@azhary.com',
            'password' => Hash::make('password'),
            'phone' => '+201000000000',
            'date_of_birth' => '1990-01-01',
            'currency' => 'EGP',
            'hourly_rate' => 150.00,
        ]);
    }
}
