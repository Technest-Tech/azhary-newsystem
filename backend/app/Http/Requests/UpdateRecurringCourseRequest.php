<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRecurringCourseRequest extends FormRequest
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
            'subject_id' => ['nullable', 'exists:subjects,id'],
            'day_of_week' => ['sometimes', 'string', 'in:Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday'],
            'class_time' => ['sometimes'],
            'duration_minutes' => ['sometimes', 'integer', 'min:1'],
            'is_active' => ['boolean'],
        ];
    }
}
