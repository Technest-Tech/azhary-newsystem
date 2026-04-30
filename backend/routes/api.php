<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\V1\AdminAuthController;
use App\Http\Controllers\Api\V1\TeacherAuthController;

Route::prefix('v1')->group(function () {
    
    // === Admin Auth ===
    Route::prefix('admin')->group(function () {
        Route::post('/login', [AdminAuthController::class, 'login']);
        
        Route::middleware('auth:sanctum')->group(function () {
            Route::get('/me', [AdminAuthController::class, 'me']);
            Route::post('/logout', [AdminAuthController::class, 'logout']);
            
            // Core CRUD Operations
            Route::apiResource('teachers', \App\Http\Controllers\Api\V1\Admin\TeacherController::class);
            Route::apiResource('students', \App\Http\Controllers\Api\V1\Admin\StudentController::class);
            
            // Course CRUD + manual-override surfaces
            Route::get('courses/stats', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'stats']);
            Route::apiResource('courses', \App\Http\Controllers\Api\V1\Admin\CourseController::class);
            Route::post('courses/{id}/restore', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'restore']);
            Route::patch('courses/{course}/n-value', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'overrideNValue']);
            Route::patch('courses/{course}/lesson-name', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'overrideLessonName']);
            Route::post('courses/{course}/move-cycle', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'moveCycle']);
            Route::post('courses/{course}/revert-approval', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'revertApproval']);
            Route::get('courses/{course}/audit-log', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'auditLog']);
            Route::post('courses/{course}/whatsapp/send', [\App\Http\Controllers\Api\V1\Admin\CourseController::class, 'sendReport']);

            Route::apiResource('recurring-courses', \App\Http\Controllers\Api\V1\Admin\RecurringCourseController::class);
            Route::post('recurring-courses/{recurringCourse}/generate', [\App\Http\Controllers\Api\V1\Admin\RecurringCourseController::class, 'generate']);
            Route::post('recurring-courses/{recurringCourse}/preview', [\App\Http\Controllers\Api\V1\Admin\RecurringCourseController::class, 'preview']);
            Route::apiResource('subjects', \App\Http\Controllers\Api\V1\Admin\SubjectController::class);
            Route::apiResource('evaluations', \App\Http\Controllers\Api\V1\Admin\EvaluationController::class);
            Route::apiResource('payment-statuses', \App\Http\Controllers\Api\V1\Admin\PaymentStatusController::class);

            // Payment cycle lifecycle
            Route::get('payment-cycles/stats', [\App\Http\Controllers\Api\V1\Admin\PaymentCycleController::class, 'stats']);
            Route::get('payment-cycles', [\App\Http\Controllers\Api\V1\Admin\PaymentCycleController::class, 'index']);
            Route::get('payment-cycles/{paymentCycle}', [\App\Http\Controllers\Api\V1\Admin\PaymentCycleController::class, 'show']);
            Route::patch('payment-cycles/{paymentCycle}', [\App\Http\Controllers\Api\V1\Admin\PaymentCycleController::class, 'update']);
            Route::post('payment-cycles/{paymentCycle}/activate', [\App\Http\Controllers\Api\V1\Admin\PaymentCycleController::class, 'activate']);
            Route::post('payment-cycles/{paymentCycle}/force-pay', [\App\Http\Controllers\Api\V1\Admin\PaymentCycleController::class, 'forcePay']);
            Route::post('payment-cycles/{paymentCycle}/rollback', [\App\Http\Controllers\Api\V1\Admin\PaymentCycleController::class, 'rollback']);

            // Notifications + absence approval workflow
            Route::get('notifications/stats', [\App\Http\Controllers\Api\V1\Admin\NotificationController::class, 'stats']);
            Route::get('notifications', [\App\Http\Controllers\Api\V1\Admin\NotificationController::class, 'index']);
            Route::put('notifications/{notification}/read', [\App\Http\Controllers\Api\V1\Admin\NotificationController::class, 'markAsRead']);
            Route::post('notifications/{notification}/approve', [\App\Http\Controllers\Api\V1\Admin\NotificationController::class, 'approve']);
            Route::post('notifications/{notification}/reject', [\App\Http\Controllers\Api\V1\Admin\NotificationController::class, 'reject']);
            Route::delete('notifications/{notification}', [\App\Http\Controllers\Api\V1\Admin\NotificationController::class, 'destroy']);

            // Recovery dashboard + audit log
            Route::get('recovery', [\App\Http\Controllers\Api\V1\Admin\RecoveryController::class, 'index']);
            Route::post('recovery/students/{id}', [\App\Http\Controllers\Api\V1\Admin\RecoveryController::class, 'restoreStudent']);
            Route::post('recovery/teachers/{id}', [\App\Http\Controllers\Api\V1\Admin\RecoveryController::class, 'restoreTeacher']);
            Route::get('audit-log', [\App\Http\Controllers\Api\V1\Admin\AuditLogController::class, 'index']);

            Route::get('analytics', [\App\Http\Controllers\Api\V1\Admin\AnalyticsController::class, 'index']);
        });
    });

    // === Teacher Auth ===
    Route::prefix('teacher')->group(function () {
        Route::post('/login', [TeacherAuthController::class, 'login']);
        
        Route::middleware('auth:sanctum')->group(function () {
            Route::get('/me', [TeacherAuthController::class, 'me']);
            Route::post('/logout', [TeacherAuthController::class, 'logout']);
            
            // Teacher specific operations
            Route::get('/schedule', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'getSchedule']);
            Route::get('/students', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'getStudents']);
            Route::get('/courses', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'getCourses']);
            Route::get('/courses/stats', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'getCoursesStats']);
            Route::post('/courses', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'storeCourse']);
            Route::patch('/courses/{id}', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'updateCourse']);
            Route::delete('/courses/{id}', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'deleteCourse']);
            Route::post('/courses/{id}/evaluate', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'submitEvaluation']);
            Route::post('/recurring-courses', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'storeRecurring']);
            Route::get('/subjects', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'getSubjects']);
            Route::get('/evaluations', [\App\Http\Controllers\Api\V1\Teacher\DashboardController::class, 'getEvaluations']);
        });
    });

});

