<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class PaymentCycle extends Model
{
    use HasFactory, SoftDeletes;

    public const STATUS_ACTIVE = 'active';
    public const STATUS_AWAITING_PAYMENT = 'awaiting_payment';
    public const STATUS_PARTIAL = 'partial';
    public const STATUS_OVERDUE = 'overdue';
    public const STATUS_PAID = 'paid';
    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [
        self::STATUS_ACTIVE,
        self::STATUS_AWAITING_PAYMENT,
        self::STATUS_PARTIAL,
        self::STATUS_OVERDUE,
        self::STATUS_PAID,
        self::STATUS_CANCELLED,
    ];

    protected $fillable = [
        'student_id',
        'round_number',
        'package_limit_hours',
        'package_limit_minutes',
        'package_rate_amount',
        'status',
        'opened_at',
        'completed_at',
        'paid_at',
        'cancelled_at',
        'total_minutes_consumed',
        'total_hours_consumed',
        'total_income',
        'amount_paid',
        'notes',
    ];

    protected $casts = [
        'package_limit_hours' => 'decimal:2',
        'package_limit_minutes' => 'integer',
        'package_rate_amount' => 'decimal:2',
        'total_minutes_consumed' => 'integer',
        'total_hours_consumed' => 'decimal:2',
        'total_income' => 'decimal:2',
        'amount_paid' => 'decimal:2',
        'opened_at' => 'datetime',
        'completed_at' => 'datetime',
        'paid_at' => 'datetime',
        'cancelled_at' => 'datetime',
    ];

    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    public function courses()
    {
        return $this->hasMany(Course::class)
            ->orderBy('course_date')
            ->orderBy('class_time')
            ->orderBy('id');
    }

    public function payments()
    {
        return $this->hasMany(PaymentCyclePayment::class);
    }

    public function auditLogs()
    {
        return $this->hasMany(CourseAuditLog::class);
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function isAwaitingPayment(): bool
    {
        return in_array($this->status, [
            self::STATUS_AWAITING_PAYMENT,
            self::STATUS_PARTIAL,
            self::STATUS_OVERDUE,
        ], true);
    }

    public function isClosed(): bool
    {
        return in_array($this->status, [self::STATUS_PAID, self::STATUS_CANCELLED], true);
    }

    public function remainingMinutes(): int
    {
        return max(0, $this->package_limit_minutes - $this->total_minutes_consumed);
    }
}
