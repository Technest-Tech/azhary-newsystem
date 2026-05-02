<?php

namespace Database\Seeders;

use App\Models\Evaluation;
use App\Models\PaymentStatus;
use App\Models\Subject;
use Illuminate\Database\Seeder;

class SettingsSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Subjects
        $subjects = [
            ['name' => 'Arabic Language'],
            ['name' => 'Quran Memorization'],
            ['name' => 'Islamic Studies'],
        ];
        foreach ($subjects as $subject) {
            Subject::firstOrCreate(['name' => $subject['name']]);
        }

        // 2. Evaluations
        $evaluations = [
            ['name' => 'Excellent', 'min_percentage' => 90, 'max_percentage' => 100, 'color' => '#10B981'],
            ['name' => 'Very Good', 'min_percentage' => 80, 'max_percentage' => 89, 'color' => '#3B82F6'],
            ['name' => 'Good', 'min_percentage' => 70, 'max_percentage' => 79, 'color' => '#F59E0B'],
            ['name' => 'Needs Improvement', 'min_percentage' => 0, 'max_percentage' => 69, 'color' => '#EF4444'],
        ];
        foreach ($evaluations as $eval) {
            Evaluation::firstOrCreate(['name' => $eval['name']], $eval);
        }

        // 3. Payment Statuses
        $paymentStatuses = [
            ['name' => 'PAYÉ', 'display_name' => 'Paid', 'color' => '#10B981'],
            ['name' => 'EN ATTENTE', 'display_name' => 'Pending', 'color' => '#F59E0B'],
            ['name' => 'ARRÊTÉ', 'display_name' => 'Stopped', 'color' => '#EF4444'],
        ];
        foreach ($paymentStatuses as $status) {
            PaymentStatus::firstOrCreate(['name' => $status['name']], $status);
        }
    }
}
