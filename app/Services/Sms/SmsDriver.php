<?php

namespace App\Services\Sms;

interface SmsDriver
{
    /**
     * Send a plain-text SMS to the given phone number.
     */
    public function send(string $to, string $message): void;
}