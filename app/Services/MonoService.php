<?php

namespace App\Services;

use App\Contracts\CacNameSearchProvider;
use App\Services\Concerns\CapturesApiResponse;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class MonoService implements CacNameSearchProvider
{
    use CapturesApiResponse;

    private string $baseUrl;
    private string $secretKey;

    public function __construct()
    {
        $this->baseUrl = rtrim(config('services.mono.base_url', 'https://api.withmono.com'), '/');
        $this->secretKey = (string) config('services.mono.secret_key');
    }

    /**
     * Checks CAC business-name availability via Mono's CAC Lookup
     * (GET /v3/lookup/cac?search=&exact=true).
     *
     * Like Prembly, Mono doesn't expose a dedicated "is this name free"
     * endpoint — this uses the general business lookup and treats an
     * exact (case-insensitive, whitespace-normalized) match against
     * `approved_name` in the results as "taken". exact=true is passed so
     * Mono only returns names that start with the search term, rather
     * than any loosely-matching business — keeping `similar` genuinely
     * relevant instead of a broad, noisy list.
     *
     * Returns ['available' => bool, 'similar' => string[]] on a normal
     * response, or null if the call itself failed (network error, non-2xx,
     * status !== "successful", or an unexpected payload shape) — callers
     * persist that as succeeded = false rather than a false "taken" result.
     */
    public function checkName(string $name, string $entityType): ?array
    {
        try {
            $response = Http::withHeaders([
                'mono-sec-key' => $this->secretKey,
                'accept' => 'application/json',
            ])
                ->timeout(15)
                ->get("{$this->baseUrl}/v3/lookup/cac", [
                    'search' => $name,
                    'exact' => 'true',
                ]);

            $this->captureApiResponse($response);

            if (! $response->successful()) {
                Log::warning('Mono CAC name search failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return null;
            }

            $payload = $response->json();

            if (! is_array($payload) || ($payload['status'] ?? null) !== 'successful' || ! array_key_exists('data', $payload)) {
                Log::warning('Mono CAC name search returned an unexpected payload', ['payload' => $payload]);

                return null;
            }

            $matches = array_values(array_filter(array_map(
                fn (array $company) => $company['approved_name'] ?? null,
                $payload['data'] ?? []
            )));

            $normalize = fn (string $value) => Str::of($value)->lower()->squish()->toString();
            $target = $normalize($name);

            $exactMatch = collect($matches)->contains(fn (string $matchName) => $normalize($matchName) === $target);

            return [
                'available' => ! $exactMatch,
                'similar' => array_values(array_diff($matches, [$name])),
            ];
        } catch (ConnectionException $e) {
            Log::warning('Mono CAC name search connection error', ['message' => $e->getMessage()]);

            return null;
        }
    }
}