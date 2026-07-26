<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class PaystackService
{
    protected string $baseUrl = 'https://api.paystack.co';
    protected string $secretKey;

    public function __construct()
    {
        $this->secretKey = (string) config('services.paystack.secret_key');
    }

    /**
     * @return array{authorization_url: string, access_code: string, reference: string}
     */
    public function initialize(string $email, float $amountNaira, string $reference, string $callbackUrl, array $metadata = []): array
    {
        $response = Http::withToken($this->secretKey)
            ->post("{$this->baseUrl}/transaction/initialize", [
                'email' => $email,
                // Paystack expects the smallest currency unit — kobo for NGN.
                'amount' => (int) round($amountNaira * 100),
                'reference' => $reference,
                'callback_url' => $callbackUrl,
                'metadata' => $metadata,
            ]);

        if (! $response->successful() || ! $response->json('status')) {
            throw new RuntimeException($response->json('message') ?? 'Unable to start Paystack transaction.');
        }

        return $response->json('data');
    }

    /**
     * @return array{status: string, amount: int, reference: string, gateway_response: string, ...}
     */
    public function verify(string $reference): array
    {
        $response = Http::withToken($this->secretKey)
            ->get("{$this->baseUrl}/transaction/verify/{$reference}");

        if (! $response->successful() || ! $response->json('status')) {
            throw new RuntimeException($response->json('message') ?? 'Unable to verify Paystack transaction.');
        }

        return $response->json('data');
    }
    

    /**
     * Paystack signs webhook bodies with HMAC-SHA512 using the secret key,
     * sent in the x-paystack-signature header — verify before trusting
     * any webhook payload.
     */
    public function verifyWebhookSignature(string $rawPayload, ?string $signature): bool
    {
        if (! $signature) {
            return false;
        }

        $expected = hash_hmac('sha512', $rawPayload, $this->secretKey);

        return hash_equals($expected, $signature);
    }
}

