<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCourseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'teacher_id' => ['required', 'exists:teachers,id'],
            'student_id' => ['required', 'exists:students,id'],
            'course_date' => ['required', 'date'],
            'class_time' => ['required'], // time format
            'duration_hours' => ['required', 'integer', 'min:0'],
            'duration_minutes' => ['required', 'integer', 'min:0', 'max:59'],
            'status' => ['nullable', 'in:Present,Absent,Free'],
            'admin_status' => ['nullable', 'in:approved,pending,rejected'],
            'is_recurring' => ['boolean'],
            'recurring_course_id' => ['nullable', 'exists:recurring_courses,id'],
            'content' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
