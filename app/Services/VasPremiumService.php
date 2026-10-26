<?php

namespace App\Services;

use App\Contracts\CacNameSearchProvider;
use App\Services\Concerns\CapturesApiResponse;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class VasPremiumService implements CacNameSearchProvider
{
    use CapturesApiResponse;

    private const COMPANY_NAME_KEYS = [
        'entity_name', 'approved_name', 'approvedName', 'companyName', 'company_name',
        'businessName', 'business_name', 'name',
    ];

    private const WRAPPER_KEYS = ['data', 'results', 'result', 'items', 'records', 'content'];

    private string $baseUrl;
    private string $apiKey;
    private string $searchPath;
    private string $searchType;
    private string $authHeader;
    private string $authScheme;
    private int $timeout;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('services.cac_vas.base_url'), '/');
        $this->apiKey = (string) config('services.cac_vas.api_key');
        $this->searchPath = '/'.ltrim((string) (config('services.cac_vas.search_path') ?: '/api/vas/validation/open-search/company'), '/');
        $this->searchType = strtoupper((string) (config('services.cac_vas.search_type') ?: 'PREFIX'));
        $this->authHeader = (string) (config('services.cac_vas.auth_header') ?: 'X_API_KEY');
        $this->authScheme = trim((string) config('services.cac_vas.auth_scheme', ''));
        $this->timeout = max(1, (int) config('services.cac_vas.timeout', 15));
    }

    /**
     * Checks CAC business-name availability via the CAC VAS Open Search
     * "Company Search" endpoint (POST /api/vas/validation/open-search/company).
     *
     * There is no dedicated "is this name free" call, so this searches by
     * name (PREFIX by default) and treats a normalized exact match against
     * a returned `entity_name` as "taken". Names that merely start with the
     * search term are returned as `similar`.
     *
     * Safety rule: "available" is only ever returned when VAS positively
     * said there were no matches (an empty result list, or a "company not
     * found" response). Anything else — missing config, a bad API key, an
     * insufficient-balance 403, an unknown payload shape, an outage —
     * returns null so it's recorded as a failed search instead of telling
     * a customer a taken name is free.
     *
     * Returns ['available' => bool, 'similar' => string[]] or null.
     */
    public function checkName(string $name, string $entityType): ?array
    {
        if ($this->baseUrl === '' || $this->apiKey === '') {
            Log::warning('VAS Premium CAC name search skipped: CAC_VAS_BASE_URL / CAC_VAS_API_KEY not set');

            return null;
        }

        try {
            $response = $this->search($name);
        } catch (ConnectionException $e) {
            Log::warning('VAS Premium CAC name search connection error', ['message' => $e->getMessage()]);

            return null;
        }

        $this->captureApiResponse($response);

        if (! $response->successful()) {
            if ($this->looksLikeNoMatch($response)) {
                return ['available' => true, 'similar' => []];
            }

            // 401 = bad API key; 403 = insufficient balance or no permission.
            Log::warning('VAS Premium CAC name search failed', [
                'status' => $response->status(),
                'path' => $this->searchPath,
                'body' => $response->body(),
            ]);

            return null;
        }

        $payload = $response->json();

        if (! is_array($payload)) {
            Log::warning('VAS Premium CAC name search returned an unexpected payload', ['body' => $response->body()]);

            return null;
        }

        // Defensive: a 200 carrying a failure flag is not a verdict.
        if (($payload['success'] ?? null) === false) {
            if ($this->looksLikeNoMatch($response)) {
                return ['available' => true, 'similar' => []];
            }

            Log::warning('VAS Premium CAC name search reported failure', ['body' => $response->body()]);

            return null;
        }

        $companies = $this->extractCompanies($payload);

        if ($companies === null) {
            Log::warning('VAS Premium CAC name search payload shape not recognised', ['body' => $response->body()]);

            return null;
        }

        $matches = array_values(array_unique(array_filter(array_map(
            fn ($company) => is_array($company) ? $this->companyName($company) : null,
            $companies
        ))));

        $target = $this->normalize($name);
        $exactMatch = collect($matches)->contains(fn (string $match) => $this->normalize($match) === $target);

        return [
            'available' => ! $exactMatch,
            'similar' => array_values(array_filter($matches, fn (string $match) => $this->normalize($match) !== $target)),
        ];
    }

    private function search(string $name): Response
    {
        $authValue = $this->authScheme !== '' ? $this->authScheme.' '.$this->apiKey : $this->apiKey;

        return Http::withHeaders([$this->authHeader => $authValue])
            ->acceptJson()
            ->asJson()
            ->timeout($this->timeout)
            ->post($this->baseUrl.$this->searchPath, [
                'company_name' => $name,
                'filter_param' => ['search_type' => $this->searchType],
            ]);
    }

    /**
     * Pulls the list of company records out of the response envelope.
     * Returns null when the shape is unrecognised (never an empty list),
     * so an unknown shape can't be mistaken for "no matches".
     */
    private function extractCompanies(array $payload): ?array
    {
        if (array_is_list($payload)) {
            return $payload;
        }

        if ($this->companyName($payload) !== null) {
            return [$payload];
        }

        foreach (self::WRAPPER_KEYS as $key) {
            if (array_key_exists($key, $payload) && is_array($payload[$key])) {
                return $this->extractCompanies($payload[$key]);
            }
        }

        return null;
    }

    private function companyName(array $company): ?string
    {
        foreach (self::COMPANY_NAME_KEYS as $key) {
            if (isset($company[$key]) && is_string($company[$key]) && trim($company[$key]) !== '') {
                return $company[$key];
            }
        }

        return null;
    }

    /**
     * VAS answers "no such company" with a 400 whose error is "company not
     * found". Only trust a no-match when the body says so in words — a
     * bare 404 more likely means a wrong path.
     */
    private function looksLikeNoMatch(Response $response): bool
    {
        if (! in_array($response->status(), [200, 400, 404, 412, 422], true)) {
            return false;
        }

        return (bool) preg_match(
            '/not\s+found|no\s+(record|records|match|matches|result|results|company|companies|business|data)\b|does\s+not\s+exist|zero\s+results/i',
            $response->body()
        );
    }

    private function normalize(string $value): string
    {
        return Str::of($value)
            ->lower()
            ->replace('&', ' and ')
            ->replaceMatches('/[^a-z0-9\s]/', '')
            ->squish()
            ->toString();
    }
}
