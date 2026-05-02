<?php

namespace Database\Seeders;

use App\Models\Teacher;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class TeacherSeeder extends Seeder
{
    public function run(): void
    {
        Teacher::firstOrCreate(
            ['email' => 'teacher@azhary.com'],
            [
                'name' => 'Ahmed Omar',
                'password' => Hash::make('password'),
                'phone' => '+201000000000',
                'currency' => 'EGP',
                'hourly_rate' => 150.00,
            ]
        );
    }
}
