<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WhatsappDelivery extends Model
{
    use HasFactory;

    public const STATUS_QUEUED = 'queued';
    public const STATUS_SENT = 'sent';
    public const STATUS_DELIVERED = 'delivered';
    public const STATUS_FAILED = 'failed';
    public const STATUS_GAVE_UP = 'gave_up';

    protected $fillable = [
        'course_id',
        'phone',
        'provider_message_id',
        'status',
        'last_attempt_at',
        'attempts',
        'error',
    ];

    protected $casts = [
        'last_attempt_at' => 'datetime',
        'attempts' => 'integer',
    ];

    public function course()
    {
        return $this->belongsTo(Course::class);
    }
}
