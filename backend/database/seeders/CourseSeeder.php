<?php

namespace Database\Seeders;

use App\Models\Course;
use App\Models\Student;
use App\Models\Teacher;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class CourseSeeder extends Seeder
{
    public function run(): void
    {
        $teacher = Teacher::where('email', 'teacher@azhary.com')->first();
        if (!$teacher) {
            $this->command->warn('Teacher teacher@azhary.com not found, skipping CourseSeeder.');
            return;
        }

        $students = Student::where('teacher_id', $teacher->id)->take(6)->get();
        if ($students->isEmpty()) {
            $this->command->warn('No students assigned to teacher, skipping CourseSeeder.');
            return;
        }

        // Anchor on the Monday of the current week
        $weekStart = Carbon::now()->startOfWeek(Carbon::MONDAY);

        // [dayOffset (0=Mon..6=Sun), hour, durationHours, status]
        $slots = [
            [0,  9, 1, 'Present'],
            [0, 14, 2, 'Present'],
            [1, 10, 1, 'Absent'],
            [2, 11, 1, 'Present'],
            [2, 16, 1, 'Free'],
            [3,  9, 2, 'Present'],
            [4, 13, 1, 'Present'],
        ];

        foreach ($slots as $i => [$dayOffset, $hour, $durationHours, $status]) {
            $student = $students[$i % $students->count()];
            $date = $weekStart->copy()->addDays($dayOffset);
            $hourlyRate = (float) ($student->teacher_rate ?? $teacher->hourly_rate ?? 0);

            Course::firstOrCreate(
                [
                    'teacher_id' => $teacher->id,
                    'student_id' => $student->id,
                    'course_date' => $date->toDateString(),
                    'class_time' => sprintf('%02d:00:00', $hour),
                ],
                [
                    'student_name' => $student->name,
                    'n_value' => $durationHours,
                    'course_type' => $student->subject->name ?? 'Quran',
                    'name' => 'Course',
                    'total_hours' => $durationHours,
                    'income' => $durationHours * $hourlyRate,
                    'duration_hours' => $durationHours,
                    'duration_minutes' => 0,
                    'status' => $status === 'Free' ? 'Present' : $status,
                    'admin_status' => 'approved',
                ]
            );
        }

        $this->command->info('Seeded '.count($slots).' sample courses for teacher '.$teacher->email);
    }
}
