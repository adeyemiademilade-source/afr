<?php

namespace App\Services\Sms\Drivers;

use App\Services\Sms\SmsDriver;
use Illuminate\Support\Facades\Log;

/**
 * Default driver — writes to the log instead of sending a real SMS.
 * Safe fallback for local/testing environments, and for prod until a
 * real provider is configured (see TermiiSmsDriver).
 */
class LogSmsDriver implements SmsDriver
{
    public function send(string $to, string $message): void
    {
        Log::info('[sms:log-driver] would send SMS', [
            'to' => $to,
            'message' => $message,
        ]);
    }
}