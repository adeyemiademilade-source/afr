<?php

namespace App\Services\Sms\Drivers;

use App\Services\Sms\SmsDriver;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Example real-provider driver, wired for Termii (a common choice for
 * Nigerian SMS delivery). If you use a different provider (Africa's
 * Talking, Twilio, Kudisms, etc.), swap the implementation here — the
 * SmsDriver contract and everything upstream of it stays the same.
 */
class TermiiSmsDriver implements SmsDriver
{
    public function __construct(
        protected ?string $apiKey,
        protected ?string $senderId,
    ) {
    }

    public function send(string $to, string $message): void
    {
        if (! $this->apiKey) {
            Log::warning('Termii SMS driver has no API key configured; SMS not sent.', ['to' => $to]);

            return;
        }

        $response = Http::post('https://v3.api.termii.com/api/sms/send', [
            'to' => $to,
            'from' => $this->senderId ?? 'Alert',
            'sms' => $message,
            'type' => 'plain',
            'channel' => 'generic',
            'api_key' => $this->apiKey,
        ]);

        if ($response->failed()) {
            Log::error('Termii SMS send failed', [
                'to' => $to,
                'status' => $response->status(),
                'body' => $response->body(),
            ]);
        }
    }
}