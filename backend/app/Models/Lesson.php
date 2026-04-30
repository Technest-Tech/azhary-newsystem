<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Lesson extends Model
{
    use HasFactory;

    protected $fillable = [
        'student_id',
        'teacher_id',
        'subject',
        'description',
        'lesson_date',
        'duration_minutes',
        'hourly_rate',
        'total_amount',
        'status',
        'notes'
    ];

    protected $casts = [
        'lesson_date' => 'datetime',
        'duration_minutes' => 'integer',
        'hourly_rate' => 'float',
        'total_amount' => 'float',
    ];

    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }
}
