<?php

namespace App\Jobs;

use App\Models\Course;
use App\Services\WhatsAppService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/**
 * Renders the course report image and dispatches it through the wasenderapi
 * WhatsApp endpoint. Runs on the default queue when one is configured;
 * otherwise it executes synchronously inline.
 *
 * Retries on transient failure, with the final outcome recorded on the
 * matching whatsapp_deliveries row by WhatsAppService.
 */
class SendWhatsAppCourseReport implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $backoff = 30;
    public int $timeout = 90;

    public function __construct(public Course $course)
    {
    }

    public function handle(WhatsAppService $whatsapp): void
    {
        $whatsapp->sendCourseReport($this->course);
    }
}
