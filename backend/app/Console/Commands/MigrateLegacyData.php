<?php

namespace App\Console\Commands;

use App\Models\Course;
use App\Models\Notification;
use App\Models\PaymentCycle;
use App\Models\PaymentStatus;
use App\Models\RecurringCourse;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\Evaluation;
use App\Support\Duration;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Port the old_system database into the new schema.
 *
 * Strategy:
 *   - Connect to a second database via the `legacy` connection (configured
 *     in config/database.php from the LEGACY_DB_* env vars).
 *   - For every reference table (subjects, evaluations, payment_statuses,
 *     teachers, students), copy in roughly that order so FKs resolve.
 *   - For courses, group by student and emit one PaymentCycle per `round`
 *     value the legacy data carries, then port each course into its target
 *     cycle, snapshotting integer-minute durations.
 *   - Aggregate totals are recomputed at the end by running the regular
 *     CourseRecalculationService over each active cycle.
 *
 * Usage:
 *   php artisan azhary:migrate-legacy --dry-run
 *   php artisan azhary:migrate-legacy --truncate   (clears new tables first)
 */
class MigrateLegacyData extends Command
{
    protected $signature = 'azhary:migrate-legacy
                            {--dry-run : Report what would be migrated and exit}
                            {--truncate : Wipe target tables before running (destructive!)}
                            {--only=* : Only run specific stages (subjects,evaluations,payment_statuses,teachers,students,courses,recurring,notifications)}';

    protected $description = 'Migrate data from the legacy old_system database into the current schema.';

    /** @var array<string,int> */
    private array $idMaps = [
        'subjects' => [],
        'evaluations' => [],
        'payment_statuses' => [],
        'teachers' => [],
        'students' => [],
        'courses' => [],
        'recurring' => [],
    ];

    public function handle(): int
    {
        $only = $this->option('only');
        $dry = (bool) $this->option('dry-run');
        $truncate = (bool) $this->option('truncate');

        $this->info(sprintf(
            'Legacy migration starting%s%s',
            $dry ? ' [DRY RUN]' : '',
            $truncate ? ' [TRUNCATE]' : '',
        ));

        try {
            DB::connection('legacy')->getPdo();
        } catch (\Throwable $e) {
            $this->error('Cannot reach the `legacy` database connection: ' . $e->getMessage());
            $this->line('Set LEGACY_DB_HOST / LEGACY_DB_DATABASE / LEGACY_DB_USERNAME / LEGACY_DB_PASSWORD in .env.');
            return self::FAILURE;
        }

        if ($truncate && ! $dry) {
            $this->truncateTargets();
        }

        $stages = [
            'subjects' => fn () => $this->migrateSubjects($dry),
            'evaluations' => fn () => $this->migrateEvaluations($dry),
            'payment_statuses' => fn () => $this->migratePaymentStatuses($dry),
            'teachers' => fn () => $this->migrateTeachers($dry),
            'students' => fn () => $this->migrateStudents($dry),
            'courses' => fn () => $this->migrateCoursesAndCycles($dry),
            'recurring' => fn () => $this->migrateRecurring($dry),
            'notifications' => fn () => $this->migrateNotifications($dry),
        ];

        foreach ($stages as $name => $stage) {
            if (! empty($only) && ! in_array($name, $only, true)) {
                continue;
            }
            $this->newLine();
            $this->info("Stage: {$name}");
            $stage();
        }

        $this->newLine();
        $this->info('Done.');
        return self::SUCCESS;
    }

    private function truncateTargets(): void
    {
        if (! $this->confirm('This will TRUNCATE every target table. Continue?', false)) {
            $this->warn('Aborted.');
            exit(1);
        }

        DB::transaction(function () {
            DB::statement('PRAGMA foreign_keys = OFF;'); // SQLite friendly; MySQL ignores
            foreach ([
                'whatsapp_deliveries',
                'course_audit_logs',
                'payment_cycle_payments',
                'waiting_list',
                'notifications',
                'courses',
                'payment_cycles',
                'recurring_courses',
                'students',
                'teachers',
                'subjects',
                'evaluations',
                'payment_statuses',
            ] as $table) {
                DB::table($table)->delete();
            }
            DB::statement('PRAGMA foreign_keys = ON;');
        });
        $this->warn('Tables truncated.');
    }

    private function legacy(): \Illuminate\Database\ConnectionInterface
    {
        return DB::connection('legacy');
    }

    private function migrateSubjects(bool $dry): void
    {
        $rows = $this->legacy()->table('subjects')->get();
        $this->line("  found {$rows->count()} subjects");
        if ($dry) return;

        foreach ($rows as $row) {
            $model = Subject::create([
                'name' => $row->name,
                'description' => $row->description ?? null,
                'is_active' => (bool) ($row->is_active ?? true),
            ]);
            $this->idMaps['subjects'][$row->id] = $model->id;
        }
    }

    private function migrateEvaluations(bool $dry): void
    {
        $rows = $this->legacy()->table('evaluations')->get();
        $this->line("  found {$rows->count()} evaluations");
        if ($dry) return;

        foreach ($rows as $row) {
            $model = Evaluation::create([
                'name' => $row->name,
                'description' => $row->description ?? null,
                'min_percentage' => $row->min_percentage ?? null,
                'max_percentage' => $row->max_percentage ?? null,
                'icon' => $row->icon ?? null,
                'color' => $row->color ?? null,
                'is_active' => (bool) ($row->is_active ?? true),
                'sort_order' => (int) ($row->sort_order ?? 0),
            ]);
            $this->idMaps['evaluations'][$row->id] = $model->id;
        }
    }

    private function migratePaymentStatuses(bool $dry): void
    {
        $rows = $this->legacy()->table('payment_statuses')->get();
        $this->line("  found {$rows->count()} payment statuses");
        if ($dry) return;

        foreach ($rows as $row) {
            $model = PaymentStatus::create([
                'name' => $row->name,
                'display_name' => $row->display_name ?? $row->name,
                'color' => $row->color ?? '#94a3b8',
                'is_active' => (bool) ($row->is_active ?? true),
                'sort_order' => (int) ($row->sort_order ?? 0),
            ]);
            $this->idMaps['payment_statuses'][$row->id] = $model->id;
        }
    }

    private function migrateTeachers(bool $dry): void
    {
        $rows = $this->legacy()->table('teachers')->get();
        $this->line("  found {$rows->count()} teachers");
        if ($dry) return;

        foreach ($rows as $row) {
            $model = Teacher::create([
                'name' => $row->name,
                'email' => $row->email,
                'password' => $row->password, // already-hashed bcrypt
                'phone' => $row->phone ?? '',
                'date_of_birth' => $row->date_of_birth ?? null,
                'photo' => $row->photo ?? null,
                'currency' => $row->currency ?? 'USD',
                'hourly_rate' => $row->hourly_rate ?? 0.00,
            ]);
            // Bypass `hashed` cast since legacy passwords are already hashed.
            DB::table('teachers')->where('id', $model->id)->update(['password' => $row->password]);

            $this->idMaps['teachers'][$row->id] = $model->id;
        }
    }

    private function migrateStudents(bool $dry): void
    {
        $rows = $this->legacy()->table('students')->get();
        $this->line("  found {$rows->count()} students");
        if ($dry) return;

        foreach ($rows as $row) {
            $teacherId = $row->teacher_id ? ($this->idMaps['teachers'][$row->teacher_id] ?? null) : null;
            $subjectId = $row->subject_id ? ($this->idMaps['subjects'][$row->subject_id] ?? null) : null;
            $paymentStatusId = $row->payment_status_id ? ($this->idMaps['payment_statuses'][$row->payment_status_id] ?? null) : null;

            $model = Student::create([
                'name' => $row->name,
                'email' => $row->email,
                'password' => $row->password,
                'phone' => $row->phone ?? '',
                'date_of_birth' => $row->date_of_birth,
                'photo' => $row->photo ?? null,
                'color' => $row->color ?? null,
                'section' => $row->section ?? 'A',
                'package_number' => (int) ($row->package_number ?? 0),
                'hour_rate' => (float) ($row->hour_rate ?? 0),
                'package_rate' => (float) ($row->package_rate ?? 0),
                'teacher_id' => $teacherId,
                'teacher_rate' => $row->teacher_rate ?? null,
                'subject_id' => $subjectId,
                'payment_status_id' => $paymentStatusId,
            ]);
            DB::table('students')->where('id', $model->id)->update(['password' => $row->password]);

            $this->idMaps['students'][$row->id] = $model->id;
        }
    }

    /**
     * The biggest stage: invent payment_cycles from the legacy `round` integer
     * column and port every course into its target cycle. Round 0 in the
     * legacy data is "awaiting payment" — promoted to status='awaiting_payment'.
     */
    private function migrateCoursesAndCycles(bool $dry): void
    {
        // Group legacy courses by (student_id, round) to figure out which
        // cycles to create.
        $legacyCourses = $this->legacy()->table('courses')->orderBy('id')->get();
        $this->line("  found {$legacyCourses->count()} courses");
        if ($dry) return;

        // Build cycles per student.
        $byStudent = $legacyCourses->groupBy('student_id');

        foreach ($byStudent as $oldStudentId => $rows) {
            $newStudentId = $this->idMaps['students'][$oldStudentId] ?? null;
            if (! $newStudentId) continue;

            $student = Student::find($newStudentId);

            // Group by legacy round, sorted ascending; round 0 last so awaiting
            // gets the highest new round_number visually.
            $byRound = $rows->groupBy('round')->sortKeys();

            foreach ($byRound as $oldRound => $courseRows) {
                $isAwaiting = ((int) $oldRound) === 0;

                // Round-number assignment in new schema: monotonically
                // increasing. For round 0 (awaiting), give it max+1.
                $maxExisting = (int) PaymentCycle::where('student_id', $newStudentId)->max('round_number');
                $newRoundNumber = $isAwaiting
                    ? $maxExisting + 1
                    : ((int) $oldRound > 0 ? (int) $oldRound : $maxExisting + 1);

                // Pick a sensible package_limit + rate snapshot. Prefer the
                // legacy `package_limit` column on courses if present.
                $sample = $courseRows->first();
                $packageLimit = (float) ($sample->package_limit ?? $student->package_number);

                $cycle = PaymentCycle::create([
                    'student_id' => $newStudentId,
                    'round_number' => $newRoundNumber,
                    'package_limit_hours' => $packageLimit,
                    'package_limit_minutes' => (int) round($packageLimit * 60),
                    'package_rate_amount' => (float) ($student->package_rate ?? 0),
                    'status' => $isAwaiting
                        ? PaymentCycle::STATUS_AWAITING_PAYMENT
                        : PaymentCycle::STATUS_PAID,
                    'opened_at' => $courseRows->min('created_at'),
                    'completed_at' => $isAwaiting ? null : $courseRows->max('course_date'),
                    'paid_at' => $isAwaiting ? null : $courseRows->max('course_date'),
                ]);

                foreach ($courseRows as $row) {
                    $teacherId = $this->idMaps['teachers'][$row->teacher_id] ?? null;
                    if (! $teacherId) continue;

                    $hours = (int) ($row->duration_hours ?? 0);
                    $minutes = (int) ($row->duration_minutes ?? 0);
                    $totalMinutes = Duration::toMinutes($hours, $minutes);

                    $newCourse = Course::create([
                        'teacher_id' => $teacherId,
                        'student_id' => $newStudentId,
                        'payment_cycle_id' => $cycle->id,
                        'student_name' => $row->student_name ?? $student->name,
                        'class_time' => $row->class_time,
                        'course_type' => $row->course_type ?? 'Quran',
                        'name' => (string) ($row->name ?? '0'),
                        'course_date' => $row->course_date,
                        'duration_hours' => $hours,
                        'duration_minutes' => $minutes,
                        'duration_total_minutes' => $totalMinutes,
                        'total_hours' => Duration::toDecimalHours($totalMinutes),
                        'income' => (float) ($row->income ?? 0),
                        'status' => $row->status ?? 'Present',
                        'admin_status' => $row->admin_status ?? 'approved',
                        'homework' => $row->homework ?? null,
                        'evaluation_id' => $row->evaluation_id ? ($this->idMaps['evaluations'][$row->evaluation_id] ?? null) : null,
                        'content' => $row->content ?? null,
                        'notes' => $row->notes ?? null,
                        'souvenir_image' => $row->souvenir_image ?? null,
                        'is_recurring' => (bool) ($row->is_recurring ?? false),
                        'recurring_course_id' => null, // rewritten below in migrateRecurring
                        'is_manual_n_value' => (bool) ($row->is_manual_n_value ?? false),
                        'n_value' => (float) ($row->n_value ?? 0),
                        'n_value_minutes' => (int) round(((float) ($row->n_value ?? 0)) * 60),
                    ]);

                    $this->idMaps['courses'][$row->id] = $newCourse->id;
                }

                // Snapshot aggregate counts on the cycle.
                $cycle->total_minutes_consumed = (int) Course::where('payment_cycle_id', $cycle->id)
                    ->where('admin_status', 'approved')
                    ->where('status', '!=', 'Free')
                    ->sum('duration_total_minutes');
                $cycle->total_hours_consumed = round($cycle->total_minutes_consumed / 60, 2);
                $cycle->total_income = (float) Course::where('payment_cycle_id', $cycle->id)->sum('income');
                $cycle->save();
            }

            // Make sure each student has exactly one ACTIVE cycle for new
            // submissions going forward. If the highest legacy round is paid
            // and there's no awaiting cycle, open a fresh one.
            $hasActive = PaymentCycle::where('student_id', $newStudentId)
                ->where('status', PaymentCycle::STATUS_ACTIVE)->exists();
            $hasAwaiting = PaymentCycle::where('student_id', $newStudentId)
                ->whereIn('status', [
                    PaymentCycle::STATUS_AWAITING_PAYMENT,
                    PaymentCycle::STATUS_PARTIAL,
                    PaymentCycle::STATUS_OVERDUE,
                ])->exists();

            if (! $hasActive && ! $hasAwaiting) {
                $maxRound = (int) PaymentCycle::where('student_id', $newStudentId)->max('round_number');
                PaymentCycle::create([
                    'student_id' => $newStudentId,
                    'round_number' => $maxRound + 1,
                    'package_limit_hours' => (float) $student->package_number,
                    'package_limit_minutes' => ((int) $student->package_number) * 60,
                    'package_rate_amount' => (float) $student->package_rate,
                    'status' => PaymentCycle::STATUS_ACTIVE,
                    'opened_at' => now(),
                ]);
            }
        }
    }

    private function migrateRecurring(bool $dry): void
    {
        if (! $this->legacy()->getSchemaBuilder()->hasTable('recurring_courses')) {
            $this->line('  no recurring_courses table in legacy db');
            return;
        }

        $rows = $this->legacy()->table('recurring_courses')->get();
        $this->line("  found {$rows->count()} recurring templates");
        if ($dry) return;

        foreach ($rows as $row) {
            $teacherId = $this->idMaps['teachers'][$row->teacher_id] ?? null;
            $studentId = $this->idMaps['students'][$row->student_id] ?? null;
            if (! $teacherId || ! $studentId) continue;

            $model = RecurringCourse::create([
                'teacher_id' => $teacherId,
                'student_id' => $studentId,
                'student_name' => $row->student_name ?? null,
                'course_type' => $row->course_type ?? 'Quran',
                'class_time' => $row->class_time,
                'day_of_week' => $row->day_of_week,
                'duration_hours' => (int) ($row->duration_hours ?? 0),
                'duration_minutes' => (int) ($row->duration_minutes ?? 0),
                'start_date' => $row->start_date,
                'end_date' => $row->end_date ?? null,
                'recurrence_type' => $row->recurrence_type ?? 'weekly',
                'recurrence_value' => $row->recurrence_value ?? null,
                'is_active' => (bool) ($row->is_active ?? true),
            ]);
            $this->idMaps['recurring'][$row->id] = $model->id;
        }

        // Backfill recurring_course_id on courses that originated from a template.
        foreach ($this->idMaps['courses'] as $oldCourseId => $newCourseId) {
            $oldRow = $this->legacy()->table('courses')->where('id', $oldCourseId)->first();
            if ($oldRow && $oldRow->recurring_course_id && isset($this->idMaps['recurring'][$oldRow->recurring_course_id])) {
                Course::where('id', $newCourseId)->update([
                    'recurring_course_id' => $this->idMaps['recurring'][$oldRow->recurring_course_id],
                ]);
            }
        }
    }

    private function migrateNotifications(bool $dry): void
    {
        if (! $this->legacy()->getSchemaBuilder()->hasTable('notifications')) {
            $this->line('  no notifications table in legacy db');
            return;
        }

        $rows = $this->legacy()->table('notifications')->get();
        $this->line("  found {$rows->count()} notifications");
        if ($dry) return;

        foreach ($rows as $row) {
            $courseId = $row->course_id ? ($this->idMaps['courses'][$row->course_id] ?? null) : null;
            $studentId = $this->idMaps['students'][$row->student_id] ?? null;
            $teacherId = $row->teacher_id ? ($this->idMaps['teachers'][$row->teacher_id] ?? null) : null;
            if (! $studentId || ! $teacherId) continue;

            Notification::create([
                'type' => $row->type,
                'course_id' => $courseId,
                'student_id' => $studentId,
                'teacher_id' => $teacherId,
                'message' => $row->message,
                'is_read' => (bool) $row->is_read,
                'is_approved' => $row->is_approved,
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
            ]);
        }
    }
}
