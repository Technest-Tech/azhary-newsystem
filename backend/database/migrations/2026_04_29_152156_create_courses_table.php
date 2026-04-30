<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('teacher_id')->constrained('teachers')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->string('student_name');
            $table->decimal('n_value', 8, 2)->nullable();
            $table->time('class_time')->nullable();
            $table->string('course_type')->default('Quran');
            $table->string('name');
            $table->decimal('total_hours', 8, 2);
            $table->decimal('income', 10, 2);
            $table->date('course_date');
            $table->integer('duration_hours')->default(0);
            $table->integer('duration_minutes')->default(0);
            $table->enum('status', ['Present', 'Absent', 'Late'])->default('Present');
            $table->enum('admin_status', ['approved', 'pending', 'rejected'])->default('approved');
            $table->text('homework')->nullable();
            $table->foreignId('evaluation_id')->nullable()->constrained('evaluations')->nullOnDelete();
            $table->text('content')->nullable();
            $table->text('notes')->nullable();
            $table->string('souvenir_image')->nullable();
            $table->boolean('is_recurring')->default(false);
            $table->unsignedBigInteger('recurring_course_id')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('courses');
    }
};
