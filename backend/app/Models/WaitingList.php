<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WaitingList extends Model
{
    use HasFactory;

    protected $table = 'waiting_list';

    protected $fillable = [
        'teacher_id',
        'student_id',
        'student_name',
        'course_date',
        'class_time',
        'course_type',
        'duration_total_minutes',
        'duration_hours',
        'duration_minutes',
        'total_hours',
        'is_recurring',
        'recurring_course_id',
    ];

    protected $casts = [
        'course_date' => 'date',
        'duration_total_minutes' => 'integer',
        'total_hours' => 'decimal:2',
        'is_recurring' => 'boolean',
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
