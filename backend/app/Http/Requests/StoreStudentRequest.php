<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:students'],
            'password' => ['nullable', 'string', 'min:8'],
            'phone' => ['nullable', 'string', 'max:20'],
            'parent_phone' => ['nullable', 'string', 'max:20'],
            'country' => ['nullable', 'string', 'max:100'],
            'language' => ['nullable', 'string', 'max:10'],
            'date_of_birth' => ['nullable', 'date'],
            'photo' => ['nullable', 'image', 'max:2048'],
            'section' => ['nullable', 'string', 'max:10'],
            'package_number' => ['nullable', 'integer', 'min:0'],
            'hour_rate' => ['nullable', 'numeric', 'min:0'],
            'package_rate' => ['nullable', 'numeric', 'min:0'],
            'teacher_id' => ['nullable', 'exists:teachers,id'],
            'teacher_rate' => ['nullable', 'numeric', 'min:0'],
            'subject_id' => ['nullable', 'exists:subjects,id'],
            'payment_status_id' => ['nullable', 'exists:payment_statuses,id'],
            'color' => ['nullable', 'string', 'max:10'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
