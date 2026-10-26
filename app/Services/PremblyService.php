<?php

namespace App\Services;

use App\Contracts\CacNameSearchProvider;
use App\Services\Concerns\CapturesApiResponse;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PremblyService implements CacNameSearchProvider
{
    use CapturesApiResponse;

    private string $baseUrl;
    private string $apiKey;
    private string $appId;

    public function __construct()
    {
        // Sandbox and live share the same host on Prembly — the
        // environment is determined by which key you use, not the URL.
        $this->baseUrl = rtrim(config('services.prembly.base_url', 'https://api.prembly.com'), '/');
        $this->apiKey = (string) config('services.prembly.api_key');
        $this->appId = (string) config('services.prembly.app_id');
    }

    /**
     * Checks CAC business-name availability.
     *
     * Prembly doesn't expose a dedicated "is this name free" endpoint for
     * Nigerian business-name registration, so this uses their Company
     * Search With Name lookup (identitypass/verification/global/company/search)
     * and treats an exact (case-insensitive, whitespace-normalized) name
     * match in the results as "taken" — anything else returned is surfaced
     * as a similar name.
     *
     * Returns ['available' => bool, 'similar' => string[]] on a normal
     * response, or null if the Prembly call itself failed (network error,
     * non-2xx, status: false, or an unexpected payload shape) — callers
     * persist that as succeeded = false rather than a false "taken" result.
     */
    public function checkName(string $name, string $entityType): ?array
    {
        try {
            $response = Http::withHeaders([
                'app-id' => $this->appId,
                'x-api-key' => $this->apiKey,
            ])
                ->timeout(15)
                ->post("{$this->baseUrl}/identitypass/verification/global/company/search", [
                    'company_name' => $name,
                    'country_code' => 'ng',
                ]);

            $this->captureApiResponse($response);

            if (! $response->successful()) {
                Log::warning('Prembly CAC name search failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return null;
            }

            $payload = $response->json();

            if (! is_array($payload) || ($payload['status'] ?? null) !== true || ! array_key_exists('data', $payload)) {
                Log::warning('Prembly CAC name search returned an unexpected payload', ['payload' => $payload]);

                return null;
            }

            $matches = array_values(array_filter(array_map(
                fn (array $company) => $company['name'] ?? null,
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
            Log::warning('Prembly CAC name search connection error', ['message' => $e->getMessage()]);

            return null;
        }
    }
}