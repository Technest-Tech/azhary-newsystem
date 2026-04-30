<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_cycles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->unsignedInteger('round_number');
            $table->decimal('package_limit_hours', 8, 2);
            $table->unsignedInteger('package_limit_minutes');
            $table->decimal('package_rate_amount', 10, 2)->default(0);

            $table->string('status')->default('active');

            $table->timestamp('opened_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();

            $table->unsignedInteger('total_minutes_consumed')->default(0);
            $table->decimal('total_hours_consumed', 8, 2)->default(0);
            $table->decimal('total_income', 10, 2)->default(0);
            $table->decimal('amount_paid', 10, 2)->default(0);

            $table->text('notes')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->unique(['student_id', 'round_number']);
            $table->index(['student_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_cycles');
    }
};
