<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('waiting_list', function (Blueprint $table) {
            $table->id();
            $table->foreignId('teacher_id')->constrained('teachers')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->string('student_name');
            $table->date('course_date');
            $table->time('class_time')->nullable();
            $table->string('course_type')->default('Quran');
            $table->unsignedInteger('duration_total_minutes')->default(0);
            $table->integer('duration_hours')->default(0);
            $table->integer('duration_minutes')->default(0);
            $table->decimal('total_hours', 8, 2)->default(0);
            $table->boolean('is_recurring')->default(false);
            $table->unsignedBigInteger('recurring_course_id')->nullable();
            $table->timestamps();

            $table->index(['student_id', 'course_date', 'class_time']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('waiting_list');
    }
};
