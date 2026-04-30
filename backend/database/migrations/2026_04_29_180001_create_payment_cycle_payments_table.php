<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_cycle_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_cycle_id')->constrained('payment_cycles')->cascadeOnDelete();
            $table->decimal('amount', 10, 2);
            $table->string('method')->nullable();
            $table->string('reference')->nullable();
            $table->timestamp('received_at');
            $table->foreignId('recorded_by_admin_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->text('note')->nullable();
            $table->timestamps();

            $table->index(['payment_cycle_id', 'received_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_cycle_payments');
    }
};
