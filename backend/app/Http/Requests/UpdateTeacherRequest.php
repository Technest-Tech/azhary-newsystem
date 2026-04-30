<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTeacherRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation()
    {
        if ($this->has('is_active')) {
            $isActive = $this->input('is_active');
            
            if (is_string($isActive)) {
                $isActive = filter_var($isActive, FILTER_VALIDATE_BOOLEAN);
            }

            $this->merge([
                'is_active' => $isActive,
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'string', 'email', 'max:255', Rule::unique('teachers')->ignore($this->route('teacher'))],
            'password' => ['nullable', 'string', 'min:8'],
            'phone' => ['nullable', 'string', 'max:20'],
            'country' => ['nullable', 'string', 'max:100'],
            'date_of_birth' => ['nullable', 'date'],
            'photo' => ['nullable', 'image', 'max:2048'],
            'cv_url' => ['nullable', 'file', 'max:5120'],
            'currency' => ['nullable', 'string', 'max:10'],
            'hourly_rate' => ['nullable', 'numeric', 'min:0'],
            'bio' => ['nullable', 'string'],
            'is_active' => ['boolean'],
        ];
    }
}
