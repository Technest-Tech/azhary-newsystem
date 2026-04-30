<?php

namespace App\Services;

use App\Models\Course;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Models\Student;

class NotificationService
{
    /**
     * Single emitter for every notification type. Stores a structured metadata
     * payload alongside the human-readable message so the admin UI can render
     * rich detail (amounts, hour breakdowns, before/after diffs) without
     * scraping the message string.
     */
    public function emit(
        string $type,
        Student $student,
        ?Course $course = null,
        ?int $teacherId = null,
        string $message = '',
        array $metadata = [],
        ?bool $isApproved = null,
    ): Notification {
        return Notification::create([
            'type' => $type,
            'course_id' => $course?->id,
            'student_id' => $student->id,
            'teacher_id' => $teacherId ?? $course?->teacher_id ?? $student->teacher_id,
            'message' => $message,
            'metadata' => $metadata,
            'is_read' => false,
            'is_approved' => $isApproved,
        ]);
    }

    public function absenceApproval(Course $course): Notification
    {
        $student = $course->student;
        $when = trim($course->course_date?->format('Y-m-d') . ' ' . $course->class_time);

        return $this->emit(
            type: Notification::TYPE_ABSENCE_APPROVAL,
            student: $student,
            course: $course,
            message: "Pending absence on {$when} for {$student->name}",
            metadata: [
                'duration_minutes' => (int) $course->duration_total_minutes,
                'course_date' => $course->course_date?->format('Y-m-d'),
                'class_time' => $course->class_time,
            ],
            isApproved: null,
        );
    }

    public function autoApproval(Course $course, Course $triggeringCourse): Notification
    {
        $student = $course->student;
        $when = trim($course->course_date?->format('Y-m-d') . ' ' . $course->class_time);

        return $this->emit(
            type: Notification::TYPE_AUTO_APPROVAL,
            student: $student,
            course: $course,
            message: "Auto-approved absence on {$when} for {$student->name} (triggered by Present course #{$triggeringCourse->id})",
            metadata: [
                'triggered_by_course_id' => $triggeringCourse->id,
                'duration_minutes' => (int) $course->duration_total_minutes,
            ],
            isApproved: true,
        );
    }

    public function packageCompletion(PaymentCycle $cycle): Notification
    {
        $student = $cycle->student;
        $due = max(0.0, (float) $cycle->package_rate_amount - (float) $cycle->amount_paid);

        return $this->emit(
            type: Notification::TYPE_PACKAGE_COMPLETION,
            student: $student,
            message: "{$student->name} has completed round {$cycle->round_number} — payment due",
            metadata: [
                'payment_cycle_id' => $cycle->id,
                'round_number' => $cycle->round_number,
                'hours_completed' => (float) $cycle->total_hours_consumed,
                'package_rate' => (float) $cycle->package_rate_amount,
                'due_amount' => $due,
            ],
        );
    }

    public function cycleActivated(PaymentCycle $previousCycle, PaymentCycle $newCycle): Notification
    {
        $student = $newCycle->student;

        return $this->emit(
            type: Notification::TYPE_CYCLE_ACTIVATED,
            student: $student,
            message: "Round {$newCycle->round_number} activated for {$student->name}",
            metadata: [
                'previous_cycle_id' => $previousCycle->id,
                'new_cycle_id' => $newCycle->id,
                'round_number' => $newCycle->round_number,
            ],
        );
    }
}
