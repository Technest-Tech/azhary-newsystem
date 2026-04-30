<?php

namespace Database\Factories;

use App\Models\Student;
use App\Models\Teacher;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class StudentFactory extends Factory
{
    protected $model = Student::class;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => Str::random(10) . '@students.test',
            'phone' => fake()->numerify('+1##########'),
            'date_of_birth' => fake()->date(),
            'photo' => null,
            'color' => '#3366ff',
            'password' => 'password',
            'section' => 'A',
            'package_number' => 10,
            'hour_rate' => 20.00,
            'package_rate' => 200.00,
            'teacher_id' => Teacher::factory(),
            'teacher_rate' => null,
            'subject_id' => null,
            'payment_status_id' => null,
        ];
    }
}
