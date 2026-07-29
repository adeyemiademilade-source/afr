<?php

namespace App\Services\Sms;

use App\Services\Sms\Drivers\LogSmsDriver;
use App\Services\Sms\Drivers\TermiiSmsDriver;
use InvalidArgumentException;

class SmsManager
{
    /** @var array<string, SmsDriver> */
    protected array $resolved = [];

    public function driver(?string $name = null): SmsDriver
    {
        $name ??= (string) config('sms.default', 'log');

        return $this->resolved[$name] ??= $this->resolve($name);
    }

    protected function resolve(string $name): SmsDriver
    {
        return match ($name) {
            'log' => new LogSmsDriver(),
            'termii' => new TermiiSmsDriver(
                config('sms.termii.api_key'),
                config('sms.termii.sender_id'),
            ),
            default => throw new InvalidArgumentException("Unsupported SMS driver [{$name}]."),
        };
    }
}