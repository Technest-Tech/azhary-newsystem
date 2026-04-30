<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CourseAuditLog extends Model
{
    use HasFactory;

    public const ACTION_CREATED = 'created';
    public const ACTION_UPDATED = 'updated';
    public const ACTION_DELETED = 'deleted';
    public const ACTION_RESTORED = 'restored_from_trash';
    public const ACTION_APPROVED = 'approved';
    public const ACTION_REJECTED = 'rejected';
    public const ACTION_AUTO_APPROVED = 'auto_approved';
    public const ACTION_REVERTED_APPROVAL = 'reverted_approval';
    public const ACTION_SPLIT_COMPLETED = 'split_completed';
    public const ACTION_SPLIT_OVERFLOW = 'split_overflow';
    public const ACTION_N_VALUE_OVERRIDDEN = 'n_value_overridden';
    public const ACTION_LESSON_NAME_OVERRIDDEN = 'lesson_name_overridden';
    public const ACTION_CYCLE_PROMOTED = 'cycle_promoted';
    public const ACTION_MOVED_CYCLE = 'manually_moved_cycle';
    public const ACTION_FORCE_PAYMENT_ACTIVATED = 'force_payment_activated';
    public const ACTION_PAYMENT_ROLLBACK = 'payment_rollback';
    public const ACTION_RECALCULATED = 'recalculated';

    protected $fillable = [
        'course_id',
        'payment_cycle_id',
        'actor_type',
        'actor_id',
        'action',
        'before',
        'after',
        'reason',
    ];

    protected $casts = [
        'before' => 'array',
        'after' => 'array',
    ];

    public function course()
    {
        return $this->belongsTo(Course::class)->withTrashed();
    }

    public function cycle()
    {
        return $this->belongsTo(PaymentCycle::class, 'payment_cycle_id')->withTrashed();
    }

    public function actor()
    {
        return $this->morphTo();
    }
}
