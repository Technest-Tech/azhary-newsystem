<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Course extends Model
{
    use HasFactory, SoftDeletes;

    public const STATUS_PRESENT = 'Present';
    public const STATUS_ABSENT = 'Absent';
    public const STATUS_LATE = 'Late';
    public const STATUS_FREE = 'Free';

    public const ADMIN_STATUS_PENDING = 'pending';
    public const ADMIN_STATUS_APPROVED = 'approved';
    public const ADMIN_STATUS_REJECTED = 'rejected';

    public const PENDING_LESSON_NAME = '0';

    protected $fillable = [
        'teacher_id',
        'student_id',
        'payment_cycle_id',
        'student_name',
        'n_value',
        'n_value_minutes',
        'is_manual_n_value',
        'class_time',
        'course_type',
        'name',
        'total_hours',
        'income',
        'course_date',
        'duration_hours',
        'duration_minutes',
        'duration_total_minutes',
        'status',
        'admin_status',
        'homework',
        'evaluation_id',
        'content',
        'notes',
        'souvenir_image',
        'is_recurring',
        'recurring_course_id',
        'deleted_by_type',
        'deleted_by_id',
    ];

    protected $casts = [
        'n_value' => 'decimal:2',
        'n_value_minutes' => 'integer',
        'is_manual_n_value' => 'boolean',
        'total_hours' => 'decimal:2',
        'income' => 'decimal:2',
        'is_recurring' => 'boolean',
        'course_date' => 'date',
        'duration_total_minutes' => 'integer',
    ];

    public function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    public function evaluation()
    {
        return $this->belongsTo(Evaluation::class);
    }

    public function paymentCycle()
    {
        return $this->belongsTo(PaymentCycle::class);
    }

    public function auditLogs()
    {
        return $this->hasMany(CourseAuditLog::class);
    }

    public function whatsappDeliveries()
    {
        return $this->hasMany(WhatsappDelivery::class);
    }

    public function deletedBy()
    {
        return $this->morphTo();
    }

    public function isPending(): bool
    {
        return $this->admin_status === self::ADMIN_STATUS_PENDING;
    }

    public function isApproved(): bool
    {
        return $this->admin_status === self::ADMIN_STATUS_APPROVED;
    }

    public function isFree(): bool
    {
        return $this->status === self::STATUS_FREE;
    }

    public function consumesPackage(): bool
    {
        return $this->isApproved() && $this->status !== self::STATUS_FREE;
    }
}
