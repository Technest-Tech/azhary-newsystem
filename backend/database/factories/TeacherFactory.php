<?php

namespace Database\Factories;

use App\Models\Teacher;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class TeacherFactory extends Factory
{
    protected $model = Teacher::class;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => Str::random(10) . '@example.test',
            'phone' => fake()->numerify('+1##########'),
            'date_of_birth' => fake()->date(),
            'photo' => null,
            'password' => 'password',
            'currency' => 'USD',
            'hourly_rate' => 20.00,
        ];
    }
}
