<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCourseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'teacher_id' => ['sometimes', 'exists:teachers,id'],
            'student_id' => ['sometimes', 'exists:students,id'],
            'course_date' => ['sometimes', 'date'],
            'class_time' => ['sometimes'], 
            'duration_hours' => ['sometimes', 'integer', 'min:0'],
            'duration_minutes' => ['sometimes', 'integer', 'min:0', 'max:59'],
            'status' => ['nullable', 'in:Present,Absent,Free'],
            'admin_status' => ['nullable', 'in:approved,pending,rejected'],
            'is_recurring' => ['boolean'],
            'content' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
