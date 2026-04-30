<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PaymentCyclePayment extends Model
{
    use HasFactory;

    protected $fillable = [
        'payment_cycle_id',
        'amount',
        'method',
        'reference',
        'received_at',
        'recorded_by_admin_id',
        'note',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'received_at' => 'datetime',
    ];

    public function cycle()
    {
        return $this->belongsTo(PaymentCycle::class, 'payment_cycle_id');
    }

    public function recordedBy()
    {
        return $this->belongsTo(Admin::class, 'recorded_by_admin_id');
    }
}
