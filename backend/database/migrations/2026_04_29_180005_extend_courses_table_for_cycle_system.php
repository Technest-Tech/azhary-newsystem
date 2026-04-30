<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('courses', function (Blueprint $table) {
            $table->foreignId('payment_cycle_id')
                ->nullable()
                ->after('student_id')
                ->constrained('payment_cycles')
                ->nullOnDelete();

            $table->unsignedInteger('duration_total_minutes')->default(0)->after('duration_minutes');
            $table->unsignedInteger('n_value_minutes')->default(0)->after('n_value');
            $table->boolean('is_manual_n_value')->default(false)->after('n_value_minutes');

            $table->softDeletes();
            $table->string('deleted_by_type')->nullable()->after('deleted_at');
            $table->unsignedBigInteger('deleted_by_id')->nullable()->after('deleted_by_type');

            $table->index(['student_id', 'payment_cycle_id']);
            $table->index(['student_id', 'course_date', 'class_time']);
        });

        Schema::table('courses', function (Blueprint $table) {
            $table->string('status')->default('Present')->change();
        });
    }

    public function down(): void
    {
        Schema::table('courses', function (Blueprint $table) {
            $table->dropForeign(['payment_cycle_id']);
            $table->dropIndex(['student_id', 'payment_cycle_id']);
            $table->dropIndex(['student_id', 'course_date', 'class_time']);
            $table->dropColumn([
                'payment_cycle_id',
                'duration_total_minutes',
                'n_value_minutes',
                'is_manual_n_value',
                'deleted_at',
                'deleted_by_type',
                'deleted_by_id',
            ]);
        });
    }
};
