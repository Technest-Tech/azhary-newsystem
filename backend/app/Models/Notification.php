<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    use HasFactory;

    public const TYPE_ABSENCE_APPROVAL = 'absence_approval';
    public const TYPE_PROGRESS_UPDATE = 'progress_update';
    public const TYPE_BIRTHDAY = 'birthday';
    public const TYPE_AUTO_APPROVAL = 'auto_approval';
    public const TYPE_PACKAGE_COMPLETION = 'package_completion';
    public const TYPE_CYCLE_ACTIVATED = 'cycle_activated';

    protected $fillable = [
        'type',
        'course_id',
        'student_id',
        'teacher_id',
        'message',
        'metadata',
        'is_read',
        'is_approved',
    ];

    protected $casts = [
        'is_read' => 'boolean',
        'is_approved' => 'boolean',
        'metadata' => 'array',
    ];

    public function course()
    {
        return $this->belongsTo(Course::class);
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }
}
