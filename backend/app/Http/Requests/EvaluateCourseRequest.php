<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class EvaluateCourseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'in:Present,Absent,Free'],
            'content' => ['nullable', 'string'],
            'homework' => ['nullable', 'string'],
            'evaluation_id' => ['nullable', 'exists:evaluations,id'],
            'notes' => ['nullable', 'string'],
            'souvenir_image' => ['nullable', 'image', 'max:5120'], // 5MB max
        ];
    }
}
