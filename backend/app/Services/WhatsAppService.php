<?php

namespace App\Services;

use App\Models\Course;
use App\Models\WhatsappDelivery;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * WhatsApp delivery via wasenderapi.com — ported 1:1 from old_system.
 *
 * Generates a PNG image of the course report (via Browsershot when available,
 * otherwise a graceful skip), uploads it to a publicly accessible /reports/
 * URL, then calls the wasender /send-message endpoint.
 *
 * Every send attempt creates / updates a WhatsappDelivery row so failures
 * surface in the recovery dashboard.
 */
class WhatsAppService
{
    private string $apiUrl;
    private string $apiKey;

    public function __construct()
    {
        $this->apiUrl = (string) config('services.wasender.api_url', 'https://wasenderapi.com/api');
        $this->apiKey = (string) config('services.wasender.api_key', '');
    }

    public function isConfigured(): bool
    {
        return $this->apiKey !== '';
    }

    public function formatPhoneToJid(string $phoneNumber): string
    {
        $phone = preg_replace('/[^0-9]/', '', $phoneNumber) ?? '';
        return $phone . '@s.whatsapp.net';
    }

    /**
     * Save image bytes under public/reports/ and return a public URL the
     * wasender API can fetch.
     */
    public function uploadImage(string $imageContent, string $filename): string
    {
        $publicPath = public_path('reports');
        if (! file_exists($publicPath)) {
            mkdir($publicPath, 0755, true);
        }
        $filePath = $publicPath . '/' . $filename;
        file_put_contents($filePath, $imageContent);
        chmod($filePath, 0644);

        $baseUrl = rtrim((string) config('app.url'), '/');
        return $baseUrl . '/reports/' . $filename;
    }

    public function uploadPdf(string $pdfContent, string $filename): string
    {
        $path = 'reports/' . $filename;
        Storage::disk('public')->put($path, $pdfContent);
        $baseUrl = rtrim((string) config('app.url'), '/');
        return $baseUrl . '/storage/' . $path;
    }

    public function sendImage(string $phoneNumber, string $imageContent, string $fileName, ?string $caption = null): array
    {
        try {
            $jid = $this->formatPhoneToJid($phoneNumber);
            $imageUrl = $this->uploadImage($imageContent, $fileName);

            $payload = [
                'to' => $jid,
                'imageUrl' => $imageUrl,
            ];
            if ($caption) {
                $payload['caption'] = $caption;
            }

            Log::info('Sending image via WhatsApp', [
                'phone' => $phoneNumber, 'url' => $imageUrl, 'file' => $fileName,
            ]);

            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $this->apiKey,
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])->timeout(30)->post($this->apiUrl . '/send-message', $payload);

            $responseData = $response->json();
            $statusCode = $response->status();

            if ($response->successful()) {
                Log::info('WhatsApp image sent', compact('phoneNumber', 'fileName', 'imageUrl', 'statusCode'));
                return [
                    'success' => true,
                    'data' => $responseData,
                    'message_id' => $responseData['id'] ?? null,
                    'image_url' => $imageUrl,
                ];
            }

            Log::error('WhatsApp API error', [
                'phone' => $phoneNumber, 'status' => $statusCode, 'payload' => $payload, 'response' => $responseData,
            ]);

            return [
                'success' => false,
                'error' => $responseData['message'] ?? $response->body() ?? 'Unknown error',
                'status_code' => $statusCode,
                'image_url' => $imageUrl,
            ];
        } catch (\Throwable $e) {
            Log::error('WhatsApp service exception', ['phone' => $phoneNumber, 'error' => $e->getMessage()]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    public function sendDocument(string $phoneNumber, string $pdfContent, string $fileName, ?string $caption = null): array
    {
        try {
            $jid = $this->formatPhoneToJid($phoneNumber);
            $documentUrl = $this->uploadPdf($pdfContent, $fileName);

            $payload = [
                'to' => $jid,
                'documentUrl' => $documentUrl,
                'fileName' => $fileName,
            ];
            if ($caption) {
                $payload['caption'] = $caption;
            }

            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $this->apiKey,
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])->timeout(30)->post($this->apiUrl . '/send-message', $payload);

            if ($response->successful()) {
                return ['success' => true, 'data' => $response->json(), 'message_id' => $response->json('id')];
            }
            return ['success' => false, 'error' => $response->body(), 'status_code' => $response->status()];
        } catch (\Throwable $e) {
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    public function sendText(string $phoneNumber, string $text): array
    {
        try {
            $jid = $this->formatPhoneToJid($phoneNumber);
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $this->apiKey,
                'Content-Type' => 'application/json',
            ])->post($this->apiUrl . '/send-message', [
                'to' => $jid,
                'text' => $text,
            ]);

            return $response->successful()
                ? ['success' => true, 'data' => $response->json()]
                : ['success' => false, 'error' => $response->body()];
        } catch (\Throwable $e) {
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Generate a PNG report for the course and send it via WhatsApp. Mirrors
     * the old TeacherController::generateAndSendReport flow.
     *
     * Tracks every attempt in the whatsapp_deliveries table.
     */
    public function sendCourseReport(Course $course): array
    {
        $course->loadMissing(['student', 'teacher', 'evaluation']);

        // Always create a delivery row so failures show up in the recovery
        // dashboard — even when the misconfiguration is "no key" or "no phone".
        $delivery = WhatsappDelivery::create([
            'course_id' => $course->id,
            'phone' => $course->student?->phone ?? '',
            'status' => WhatsappDelivery::STATUS_QUEUED,
        ]);

        if (! $this->isConfigured()) {
            Log::warning('WASENDER_API_KEY not set; skipping send', ['course_id' => $course->id]);
            $delivery->update([
                'status' => WhatsappDelivery::STATUS_FAILED,
                'attempts' => 1,
                'last_attempt_at' => now(),
                'error' => 'WASENDER_API_KEY is not configured',
            ]);
            return ['success' => false, 'error' => 'WASENDER_API_KEY is not configured'];
        }

        if (! $course->student || ! $course->student->phone) {
            Log::warning('Cannot send report: student missing phone', ['course_id' => $course->id]);
            $delivery->update([
                'status' => WhatsappDelivery::STATUS_FAILED,
                'attempts' => 1,
                'last_attempt_at' => now(),
                'error' => 'Student has no phone number',
            ]);
            return ['success' => false, 'error' => 'Student has no phone number'];
        }

        try {
            $imageContent = $this->renderCourseReportImage($course);
            if ($imageContent === null) {
                $delivery->update([
                    'status' => WhatsappDelivery::STATUS_FAILED,
                    'attempts' => $delivery->attempts + 1,
                    'last_attempt_at' => now(),
                    'error' => 'Browsershot not available — install spatie/browsershot to render reports',
                ]);
                return ['success' => false, 'error' => 'Report renderer unavailable'];
            }

            $fileName = 'rapport-cours-' . $course->id . '-' . time() . '.png';

            $caption = "📚 Rapport de cours - " . ($course->student_name ?? $course->student->name) . "\n";
            $caption .= "Date: " . $course->course_date->format('d/m/Y') . "\n";
            if ($course->evaluation) {
                $caption .= "Évaluation: " . $course->evaluation->name;
            }

            $result = $this->sendImage(
                $course->student->phone,
                $imageContent,
                $fileName,
                $caption,
            );

            $delivery->update([
                'status' => $result['success'] ? WhatsappDelivery::STATUS_SENT : WhatsappDelivery::STATUS_FAILED,
                'attempts' => $delivery->attempts + 1,
                'last_attempt_at' => now(),
                'provider_message_id' => $result['message_id'] ?? null,
                'error' => $result['success'] ? null : ($result['error'] ?? 'Unknown error'),
            ]);

            return $result;
        } catch (\Throwable $e) {
            $delivery->update([
                'status' => WhatsappDelivery::STATUS_FAILED,
                'attempts' => $delivery->attempts + 1,
                'last_attempt_at' => now(),
                'error' => $e->getMessage(),
            ]);
            Log::error('sendCourseReport failed', ['course_id' => $course->id, 'error' => $e->getMessage()]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Render the report blade as a PNG via Browsershot. Returns null if
     * Browsershot is not installed (so callers can degrade gracefully).
     */
    private function renderCourseReportImage(Course $course): ?string
    {
        if (! class_exists(\Spatie\Browsershot\Browsershot::class)) {
            return null;
        }

        $html = view('reports.course-report', ['course' => $course])->render();

        return \Spatie\Browsershot\Browsershot::html($html)
            ->windowSize(1240, 1754)
            ->waitUntilNetworkIdle()
            ->dismissDialogs()
            ->setOption('captureBeyondViewport', true)
            ->screenshot();
    }

    /**
     * Backwards-compat alias used by older code paths.
     */
    public function sendEvaluationReport(Course $course): bool
    {
        $result = $this->sendCourseReport($course);
        return (bool) ($result['success'] ?? false);
    }
}
