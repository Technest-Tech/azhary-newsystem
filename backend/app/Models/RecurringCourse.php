<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RecurringCourse extends Model
{
    use HasFactory;

    protected $fillable = [
        'teacher_id',
        'student_id',
        'student_name',
        'course_type',
        'class_time',
        'day_of_week',
        'duration_hours',
        'duration_minutes',
        'start_date',
        'end_date',
        'recurrence_type',
        'recurrence_value',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }
}
