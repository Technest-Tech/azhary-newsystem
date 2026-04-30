<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class Student extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    protected $fillable = [
        'name',
        'email',
        'password',
        'phone',
        'date_of_birth',
        'photo',
        'color',
        'section',
        'package_number',
        'hour_rate',
        'package_rate',
        'payment_status_id',
        'teacher_id',
        'teacher_rate',
        'subject_id'
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'password' => 'hashed',
        'hour_rate' => 'decimal:2',
        'package_rate' => 'decimal:2',
        'teacher_rate' => 'decimal:2'
    ];

    public function paymentStatus()
    {
        return $this->belongsTo(PaymentStatus::class);
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class);
    }

    public function courses()
    {
        return $this->hasMany(Course::class);
    }

    public function paymentCycles()
    {
        return $this->hasMany(PaymentCycle::class);
    }

    public function activeCycle()
    {
        return $this->hasOne(PaymentCycle::class)->where('status', PaymentCycle::STATUS_ACTIVE);
    }
}
