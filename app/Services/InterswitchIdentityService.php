<?php

namespace App\Services;

use App\Support\Kyc;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * BVN / NIN lookups through Interswitch's API
 * Marketplace — same Passport client_credentials flow as InterswitchService
 * (the CAC name search), but with its own credentials/paths because each
 * Marketplace project has its own keys and API subscriptions. See
 * config/kyc.php.
 *
 * lookup() never throws and never returns anything but one of three
 * outcomes:
 *   verified   the provider positively returned a record for the number
 *   not_found  the provider positively said no such record
 *   failed     anything we can't interpret (auth, wallet, outage, wrong
 *              path, unknown payload shape)
 *
 * Safety rule, same as the CAC integration: "verified" is only returned for
 * a 2xx reply that carries identity details (or an explicit valid flag), and
 * "not_found" only when the body says so in words. A bare 404 or an
 * unrecognised shape is a failure, so a misconfigured path can never tell an
 * operator that a real BVN is invalid — or that an invalid one is fine.
 */
class InterswitchIdentityService
{
    private const ENVIRONMENTS = [
        'sandbox' => [
            'passport' => 'https://sandbox.interswitchng.com',
            'api' => 'https://sandbox.interswitchng.com',
        ],
        'production' => [
            'passport' => 'https://passport.interswitchng.com',
            'api' => 'https://api-marketplace-routing.interswitchng.com/marketplace-routing',
        ],
    ];

    /** Normalised field => provider keys it may arrive under (compared lower-case, letters/digits only). */
    private const FIELD_KEYS = [
        'first_name' => ['firstname', 'givenname', 'forename'],
        'last_name' => ['lastname', 'surname', 'familyname'],
        'middle_name' => ['middlename', 'othernames', 'othername'],
        'date_of_birth' => ['dateofbirth', 'dob', 'birthdate', 'dateofbirthday'],
        'gender' => ['gender', 'sex'],
        'phone' => ['phonenumber', 'phonenumber1', 'phone', 'mobile', 'mobilenumber', 'telephoneno'],
    ];

    private const VALID_FLAG_KEYS = ['valid', 'isvalid', 'verified', 'isverified', 'exists', 'found'];

    private const WRAPPER_DEPTH = 4;

    private string $environment;
    private string $passportBaseUrl;
    private string $baseUrl;
    private string $clientId;
    private string $clientSecret;

    public function __construct()
    {
        $env = strtolower((string) config('kyc.interswitch.environment', 'sandbox'));
        $this->environment = array_key_exists($env, self::ENVIRONMENTS) ? $env : 'sandbox';

        $hosts = self::ENVIRONMENTS[$this->environment];

        $this->passportBaseUrl = rtrim(config('kyc.interswitch.passport_base_url') ?: $hosts['passport'], '/');
        $this->baseUrl = rtrim(config('kyc.interswitch.base_url') ?: $hosts['api'], '/');
        $this->clientId = (string) config('kyc.interswitch.client_id');
        $this->clientSecret = (string) config('kyc.interswitch.client_secret');
    }

    /** Whether credentials are present — lets the page warn instead of failing on every click. */
    public function isConfigured(): bool
    {
        return $this->clientId !== '' && $this->clientSecret !== '';
    }

    public function supports(string $type): bool
    {
        return in_array($type, ['bvn', 'nin'], true) && (string) config("kyc.interswitch.{$type}.path") !== '';
    }

    /**
     * @return array{outcome: 'verified'|'not_found'|'failed', details: array<string, string|null>, http_status: int|null, message: string|null, raw: array<string, mixed>|null}
     */
    public function lookup(string $type, string $number): array
    {
        if (! $this->isConfigured()) {
            Log::warning('Interswitch KYC lookup skipped: INTERSWITCH_(KYC_)CLIENT_ID / _CLIENT_SECRET not set');

            return $this->failed('Interswitch credentials are not configured.');
        }

        if (! $this->supports($type)) {
            return $this->failed(strtoupper($type).' lookups are not configured (no endpoint path set).');
        }

        try {
            $response = $this->send($type, $number, $this->token());

            // A cached token can be revoked/expired early: refresh and retry once.
            if ($response?->status() === 401) {
                Cache::forget($this->tokenCacheKey());
                $response = $this->send($type, $number, $this->token());
            }
        } catch (ConnectionException $e) {
            Log::warning('Interswitch KYC lookup connection error', ['type' => $type, 'message' => $e->getMessage()]);

            return $this->failed('Could not reach Interswitch. Try again shortly.');
        }

        if ($response === null) {
            return $this->failed('Could not authenticate with Interswitch (check the client id/secret and environment).');
        }

        $outcome = $this->interpret($type, $response);
        $outcome['raw'] = $this->rawPayload($response, $number);

        return $outcome;
    }

    /** The provider's reply as JSON (non-JSON bodies kept as a short text snippet), minus images and the full number. */
    private function rawPayload(Response $response, string $number): ?array
    {
        $json = $response->json();

        if (is_array($json)) {
            return Kyc::sanitisePayload($json, $number);
        }

        $body = trim((string) $response->body());

        return $body === '' ? null : ['non_json_body' => mb_substr(str_replace($number, Kyc::mask($number), $body), 0, 1000)];
    }

    private function interpret(string $type, Response $response): array
    {
        $status = $response->status();
        $body = $response->json();
        $message = $this->messageFrom($body);

        if (! $response->successful()) {
            if ($this->looksLikeNoMatch($response)) {
                return $this->result('not_found', [], $status, $message);
            }

            Log::warning('Interswitch KYC lookup failed', ['type' => $type, 'status' => $status, 'message' => $message]);

            return $this->result('failed', [], $status, $message ?: "Interswitch replied with HTTP {$status}.");
        }

        if (! is_array($body)) {
            return $this->result('failed', [], $status, 'Interswitch returned an unreadable reply.');
        }

        // Some Interswitch APIs answer HTTP 200 with a failure flag/code.
        if ($this->flagsFailure($body)) {
            if ($this->looksLikeNoMatch($response)) {
                return $this->result('not_found', [], $status, $message);
            }

            return $this->result('failed', [], $status, $message ?: 'Interswitch reported a failure.');
        }

        $record = $this->findRecord($body);
        $details = $record ? $this->normalise($record) : [];

        if (($details['first_name'] ?? null) !== null || ($details['last_name'] ?? null) !== null) {
            return $this->result('verified', $details, $status, $message);
        }

        // A bare valid/exists flag (boolean-match style endpoints).
        $flag = $this->validFlag($body);
        if ($flag === true) {
            return $this->result('verified', [], $status, $message);
        }
        if ($flag === false) {
            return $this->result('not_found', [], $status, $message);
        }

        Log::warning('Interswitch KYC payload shape not recognised — check the response against your Marketplace docs', [
            'type' => $type,
            'keys' => array_keys($body),
        ]);

        return $this->result('failed', [], $status, 'Interswitch replied but the response was not recognised. Check the endpoint path and the response shape in your Marketplace docs.');
    }

    private function send(string $type, string $number, ?string $token): ?Response
    {
        if ($token === null) {
            return null;
        }

        $config = config("kyc.interswitch.{$type}");
        $path = '/'.ltrim((string) $config['path'], '/');
        $param = (string) ($config['param'] ?: $type);
        $request = Http::withToken($token)->acceptJson()->timeout(20);

        return strtoupper((string) $config['method']) === 'GET'
            ? $request->get($this->baseUrl.$path, [$param => $number])
            : $request->asJson()->post($this->baseUrl.$path, [$param => $number]);
    }

    /** First associative array in the payload that looks like an identity record. */
    private function findRecord(mixed $payload, int $depth = 0): ?array
    {
        if (! is_array($payload) || $depth > self::WRAPPER_DEPTH) {
            return null;
        }

        if (! array_is_list($payload) && $this->normalise($payload) !== array_fill_keys(array_keys(self::FIELD_KEYS), null)) {
            return $payload;
        }

        foreach ($payload as $value) {
            if (is_array($value) && ($found = $this->findRecord($value, $depth + 1)) !== null) {
                return $found;
            }
        }

        return null;
    }

    /** @return array<string, string|null> */
    private function normalise(array $record): array
    {
        $flat = [];
        foreach ($record as $key => $value) {
            if (is_string($key) && (is_string($value) || is_int($value))) {
                $flat[strtolower(preg_replace('/[^a-z0-9]/i', '', $key))] = trim((string) $value);
            }
        }

        $details = [];
        foreach (self::FIELD_KEYS as $field => $keys) {
            $details[$field] = null;
            foreach ($keys as $key) {
                if (isset($flat[$key]) && $flat[$key] !== '') {
                    $details[$field] = $flat[$key];
                    break;
                }
            }
        }

        // Keep the date readable and consistent where we can parse it.
        if ($details['date_of_birth'] !== null && ($date = Kyc::parseDate($details['date_of_birth']))) {
            $details['date_of_birth'] = $date->format('Y-m-d');
        }

        // Never keep a full phone number, only enough to recognise it.
        $details['phone'] = Kyc::maskPhone($details['phone']);

        return $details;
    }

    private function flagsFailure(array $body): bool
    {
        if (($body['success'] ?? null) === false || ($body['status'] ?? null) === false) {
            return true;
        }

        foreach (['responseCode', 'response_code', 'code'] as $key) {
            if (isset($body[$key]) && is_scalar($body[$key])
                && ! in_array((string) $body[$key], ['00', '0', '000', '0000', '200', '201'], true)) {
                return true;
            }
        }

        return false;
    }

    private function validFlag(array $body, int $depth = 0): ?bool
    {
        foreach ($body as $key => $value) {
            if (is_string($key) && is_bool($value)
                && in_array(strtolower(preg_replace('/[^a-z0-9]/i', '', $key)), self::VALID_FLAG_KEYS, true)) {
                return $value;
            }
        }

        if ($depth < self::WRAPPER_DEPTH) {
            foreach ($body as $value) {
                if (is_array($value) && ! array_is_list($value) && ($flag = $this->validFlag($value, $depth + 1)) !== null) {
                    return $flag;
                }
            }
        }

        return null;
    }

    private function messageFrom(mixed $body): ?string
    {
        if (! is_array($body)) {
            return null;
        }

        foreach (['message', 'error_description', 'description', 'responseMessage', 'error', 'detail'] as $key) {
            if (isset($body[$key]) && is_string($body[$key]) && trim($body[$key]) !== '') {
                return mb_substr(trim($body[$key]), 0, 200);
            }
        }

        return null;
    }

    /**
     * Registry lookups often answer "no such record" with a 4xx. Only trust
     * that when the body says so in words — a bare 404 more likely means a
     * wrong path.
     */
    private function looksLikeNoMatch(Response $response): bool
    {
        if (! in_array($response->status(), [200, 400, 404, 412, 422], true)) {
            return false;
        }

        return (bool) preg_match(
            '/not\s+found|no\s+(record|records|match|matches|result|results|data)\b|does\s+not\s+exist|invalid\s+(bvn|nin|number|id)|could\s+not\s+be\s+(found|verified)/i',
            $response->body()
        );
    }

    private function result(string $outcome, array $details, ?int $status, ?string $message): array
    {
        return ['outcome' => $outcome, 'details' => $details, 'http_status' => $status, 'message' => $message, 'raw' => null];
    }

    private function failed(string $message): array
    {
        return $this->result('failed', [], null, $message);
    }

    /** Passport bearer token (client_credentials), cached for its own expires_in minus a margin. */
    private function token(): ?string
    {
        $cacheKey = $this->tokenCacheKey();
        $cached = Cache::get($cacheKey);

        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $marketplace = config('kyc.interswitch.auth_mode') === 'marketplace';

        try {
            if ($marketplace) {
                $authPath = '/'.ltrim((string) config('kyc.interswitch.auth_path', '/api/v1/authentication/client'), '/');

                $response = Http::asJson()
                    ->acceptJson()
                    ->timeout(15)
                    ->post($this->baseUrl.$authPath, [
                        'clientId' => $this->clientId,
                        'clientSecret' => $this->clientSecret,
                    ]);
            } else {
                $response = Http::asForm()
                    ->withBasicAuth($this->clientId, $this->clientSecret)
                    ->timeout(15)
                    ->post("{$this->passportBaseUrl}/passport/oauth/token", ['grant_type' => 'client_credentials']);
            }
        } catch (ConnectionException $e) {
            Log::warning('Interswitch KYC token request connection error', ['message' => $e->getMessage()]);

            return null;
        }

        if (! $response->successful()) {
            Log::warning('Interswitch KYC Passport token request failed', [
                'environment' => $this->environment,
                'status' => $response->status(),
            ]);

            return null;
        }

        $token = $this->extractToken($response->json());

        if ($token === null) {
            Log::warning('Interswitch KYC token response had no recognisable token', [
                'keys' => is_array($response->json()) ? array_keys($response->json()) : [],
            ]);

            return null;
        }

        $expiresIn = (int) ($response->json('expires_in') ?? $response->json('expiresIn')
            ?? $response->json('data.expires_in') ?? $response->json('data.expiresIn') ?? 0);
        Cache::put($cacheKey, $token, now()->addSeconds($expiresIn > 0 ? max(60, $expiresIn - 300) : 3600));

        return $token;
    }

    /** Token from a flat or one-level-wrapped auth reply, under any of the usual key names. */
    private function extractToken(mixed $body): ?string
    {
        if (! is_array($body)) {
            return null;
        }

        foreach ([$body, is_array($body['data'] ?? null) ? $body['data'] : []] as $level) {
            foreach (['access_token', 'accessToken', 'token', 'jwt'] as $key) {
                if (isset($level[$key]) && is_string($level[$key]) && $level[$key] !== '') {
                    return $level[$key];
                }
            }
        }

        return null;
    }

    private function tokenCacheKey(): string
    {
        return 'interswitch-kyc:token:'.config('kyc.interswitch.auth_mode', 'passport').':'.$this->environment.':'.md5($this->clientId);
    }
}
