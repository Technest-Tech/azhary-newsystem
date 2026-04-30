<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Teacher;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AnalyticsController extends Controller
{
    public function index(Request $request)
    {
        $dateFrom = $request->filled('date_from')
            ? Carbon::parse($request->date_from)->startOfDay()
            : Carbon::now()->subMonths(12)->startOfMonth();

        $dateTo = $request->filled('date_to')
            ? Carbon::parse($request->date_to)->endOfDay()
            : Carbon::now()->endOfDay();

        $selectedTeacherId = $request->filled('teacher_id') ? (int) $request->teacher_id : null;

        $teachers = Teacher::all();

        // Base query scoped to date range (and optionally teacher)
        $baseQuery = Course::whereBetween('course_date', [$dateFrom, $dateTo]);
        if ($selectedTeacherId) {
            $baseQuery->where('teacher_id', $selectedTeacherId);
        }

        // ── Summary stats ──────────────────────────────────────────────
        $totalHours   = (float) (clone $baseQuery)->sum('total_hours');
        $totalRevenue = (float) (clone $baseQuery)->sum('income');
        $totalCourses = (clone $baseQuery)->count();
        $avgHoursPerCourse = $totalCourses > 0 ? round($totalHours / $totalCourses, 2) : 0;

        // ── Hours & Revenue by Month (line/area chart) ─────────────────
        $allCourses = (clone $baseQuery)->get();

        $hoursByMonth = $allCourses
            ->groupBy(fn($c) => Carbon::parse($c->course_date)->format('Y-m'))
            ->map(fn($month) => [
                'hours'   => round((float) $month->sum('total_hours'), 2),
                'revenue' => round((float) $month->sum('income'), 2),
                'courses' => $month->count(),
            ])
            ->sortKeys()
            ->mapWithKeys(fn($data, $key) => [
                Carbon::parse($key . '-01')->format('M Y') => $data,
            ]);

        // ── Top 5 Teachers by Hours ────────────────────────────────────
        $topTeachers = $allCourses
            ->groupBy('teacher_id')
            ->map(function ($courses, $teacherId) {
                $teacher = $courses->first()->teacher;
                return [
                    'teacher_id' => $teacherId,
                    'name'       => $teacher->name ?? 'Unknown',
                    'hours'      => round((float) $courses->sum('total_hours'), 2),
                    'revenue'    => round((float) $courses->sum('income'), 2),
                    'courses'    => $courses->count(),
                ];
            })
            ->sortByDesc('hours')
            ->take(5)
            ->values();

        // ── Courses by Day of Week (donut/pie chart) ───────────────────
        $dayOrder = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        $coursesByDay = $allCourses
            ->groupBy(fn($c) => Carbon::parse($c->course_date)->format('l'))
            ->map(fn($day, $name) => [
                'day'   => $name,
                'count' => $day->count(),
                'hours' => round((float) $day->sum('total_hours'), 2),
            ])
            ->sortBy(fn($item) => ($i = array_search($item['day'], $dayOrder)) !== false ? $i : 999)
            ->values();

        // ── Financial stats per teacher ────────────────────────────────
        $financialStats = [];
        foreach ($teachers as $teacher) {
            if ($selectedTeacherId && $selectedTeacherId !== $teacher->id) {
                continue;
            }

            $tc = Course::where('teacher_id', $teacher->id)
                ->whereBetween('course_date', [$dateFrom, $dateTo])
                ->get();

            $income  = (float) $tc->sum('income');
            $hours   = (float) $tc->sum('total_hours');
            $courses = $tc->count();

            if ($hours > 0 || $income > 0) {
                $financialStats[] = [
                    'teacher_id'       => $teacher->id,
                    'name'             => $teacher->name,
                    'income'           => round($income, 2),
                    'hours'            => round($hours, 2),
                    'courses'          => $courses,
                    'hourly_rate'      => round((float) $teacher->hourly_rate, 2),
                    'teacher_rate_cost'=> round($hours * (float) $teacher->hourly_rate, 2),
                ];
            }
        }

        return response()->json([
            'summary' => [
                'total_hours'        => round($totalHours, 2),
                'total_revenue'      => round($totalRevenue, 2),
                'total_courses'      => $totalCourses,
                'avg_hours_per_course' => $avgHoursPerCourse,
            ],
            'hours_by_month'  => $hoursByMonth,
            'top_teachers'    => $topTeachers,
            'courses_by_day'  => $coursesByDay,
            'financial_stats' => $financialStats,
            'teachers'        => $teachers->map(fn($t) => ['id' => $t->id, 'name' => $t->name])->values(),
            'filters' => [
                'date_from'  => $dateFrom->format('Y-m-d'),
                'date_to'    => $dateTo->format('Y-m-d'),
                'teacher_id' => $selectedTeacherId,
            ],
        ]);
    }
}
