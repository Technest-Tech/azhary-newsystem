<?php

namespace App\Support;

/**
 * Integer-minute duration helpers.
 *
 * The cycle math is the source of truth in integer minutes; decimal hours
 * are derived only at the boundary (display, reports). This avoids the
 * 0.1 + 0.2 != 0.3 drift the legacy system accumulated over many lessons.
 */
final class Duration
{
    public static function toMinutes(int $hours, int $minutes): int
    {
        return ($hours * 60) + $minutes;
    }

    public static function fromMinutes(int $totalMinutes): array
    {
        $totalMinutes = max(0, $totalMinutes);

        return [
            'hours' => intdiv($totalMinutes, 60),
            'minutes' => $totalMinutes % 60,
        ];
    }

    public static function toDecimalHours(int $totalMinutes): float
    {
        return round($totalMinutes / 60, 2);
    }

    public static function income(int $totalMinutes, float $hourlyRate): float
    {
        return round(($totalMinutes / 60) * $hourlyRate, 2);
    }
}
