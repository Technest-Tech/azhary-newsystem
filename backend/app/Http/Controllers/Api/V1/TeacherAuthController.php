<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Teacher;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class TeacherAuthController extends Controller
{
    public function login(Request $request)
    {
        $request->validate([
            'email'    => ['required', 'email'],
            'password' => ['required'],
        ]);

        $teacher = Teacher::where('email', $request->email)->first();

        if (! $teacher || ! Hash::check($request->password, $teacher->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match our records.'],
            ]);
        }

        // Revoke all old tokens and issue a fresh one
        $teacher->tokens()->delete();
        $token = $teacher->createToken('teacher-token', ['role:teacher'])->plainTextToken;

        return response()->json([
            'message' => 'Logged in successfully',
            'token'   => $token,
            'data'    => array_merge($teacher->makeHidden(['password'])->toArray(), ['role' => 'teacher']),
        ]);
    }

    public function me(Request $request)
    {
        $teacher = $request->user();
        return response()->json([
            'data' => array_merge($teacher->makeHidden(['password'])->toArray(), ['role' => 'teacher']),
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out successfully']);
    }
}
