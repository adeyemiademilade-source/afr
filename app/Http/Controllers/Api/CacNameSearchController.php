<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;

/**
 * Both features now run entirely on Prembly's documented APIs:
 *
 * 1. Name-availability search (hero search, Register modal) — Prembly's
 *    "Company Search With Name" endpoint. Reference:
 *    https://docs.prembly.com/reference/company-search-with-name
 *    Takes a plain company_name + country_code ("ng" for Nigeria) — no
 *    RC number needed, so (unlike Basic/Advance CAC) it can actually
 *    answer "is this brand-new name available." See show()/searchName().
 *    NOTE: this endpoint appears to draw on a broader global company
 *    registry aggregator rather than being a direct CAC mirror — it's
 *    the best confirmed option so far, but treat results as a strong
 *    signal rather than an authoritative CAC record.
 *
 * 2. Existing-company verification by RC number (KYB / onboarding) —
 *    Prembly's Basic CAC endpoint. Reference:
 *    https://docs.prembly.com/docs/basic-cac-copy
 *
 * Auth for Prembly: BOTH an `app-id` header AND an `x-api-key` header —
 * confirmed required for Company Search With Name (its reference page
 * lists both explicitly) and used the same way for Basic CAC.
 *
 * Add to .env:
 *   PREMBLY_APP_ID=xxxxxxxxxxxxxxxxxxxx
 *   PREMBLY_API_KEY=xxxxxxxxxxxxxxxxxxxx
 *
 * Add to config/services.php:
 *   'prembly' => [
 *       'app_id' => env('PREMBLY_APP_ID'),
 *       'api_key' => env('PREMBLY_API_KEY'),
 *   ],
 *
 * Add to routes/api.php:
 *   Route::get('/cac/name-search', [CacNameSearchController::class, 'show'])
 *       ->name('cac.name-search');
 *   Route::get('/cac/verify-company', [CacNameSearchController::class, 'verify'])
 *       ->name('cac.verify-company');
 */

class CacNameSearchController extends Controller
{
    protected const PREMBLY_BASE_URL = 'https://api.prembly.com';

    /**
     * Business/company name availability check via Prembly's Company
     * Search With Name endpoint.
     * GET /api/cac/name-search?name=...
     */
    public function show(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:160'],
            'type' => ['nullable', 'string'],
        ]);

        $name = trim($validated['name']);
        $cacheKey = 'cac-name-search:' . strtolower($name);

        try {
            $result = Cache::remember($cacheKey, now()->addMinutes(10), function () use ($name) {
                return $this->searchName($name);
            });

            return response()->json($result);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Unable to reach the Prembly Company Search API right now.',
            ], 502);
        }
    }

    /**
     * Confirmed request/response shape:
     * https://docs.prembly.com/reference/company-search-with-name
     */
    protected function searchName(string $name): array
    {
        $response = Http::withHeaders([
                'app-id' => config('services.prembly.app_id'),
                'x-api-key' => config('services.prembly.api_key'),
                'accept' => 'application/json',
                'content-type' => 'application/json',
            ])
            ->timeout(10)
            ->post(self::PREMBLY_BASE_URL . '/verification/global/company/search', [
                'company_name' => $name,
                'country_code' => 'ng',
            ]);

        // No confirmed sample of an empty/"not found" response yet — treat
        // a 404 the same as Mono's did, and fall through to parsing an
        // empty `data` array as "available" for a 200 with no matches.
        if ($response->status() === 404) {
            return ['available' => true, 'name' => $name, 'similar' => []];
        }

        $response->throw();

        $matches = $response->json('data', []);
        $normalizedInput = $this->normalize($name);

        $similar = [];
        $isExactMatch = false;

        foreach ($matches as $match) {
            $matchName = $match['name'] ?? null;
            if (!$matchName) {
                continue;
            }
            if ($this->normalize($matchName) === $normalizedInput) {
                $isExactMatch = true;
            } else {
                $similar[] = $matchName;
            }
        }

        return [
            'available' => !$isExactMatch,
            'name' => $name,
            'similar' => array_slice(array_values(array_unique($similar)), 0, 5),
        ];
    }

    /**
     * Existing-company verification by RC number (KYB / onboarding use
     * case), via Prembly's Basic CAC endpoint.
     * GET /api/cac/verify-company?rc_number=...&company_type=RC
     *
     * Confirmed request/response shape:
     * https://docs.prembly.com/docs/basic-cac-copy
     */
    public function verify(Request $request)
    {
        $validated = $request->validate([
            'rc_number' => ['required', 'string'],
            // "BN" | "RC" | "IT" — defaults to RC per Prembly's docs
            'company_type' => ['nullable', 'string'],
            'company_name' => ['nullable', 'string'],
        ]);

        try {
            $response = Http::withHeaders([
                    'app-id' => config('services.prembly.app_id'),
                    'x-api-key' => config('services.prembly.api_key'),
                    'accept' => 'application/json',
                    'content-type' => 'application/json',
                ])
                ->timeout(10)
                ->post(self::PREMBLY_BASE_URL . '/verification/cac', [
                    'rc_number' => $validated['rc_number'],
                    'company_type' => $validated['company_type'] ?? 'RC',
                    'company_name' => $validated['company_name'] ?? null,
                ])
                ->throw();

            $body = $response->json();

            if (!($body['status'] ?? false)) {
                return response()->json([
                    'found' => false,
                    'message' => $body['detail'] ?? 'No matching company found.',
                ], 404);
            }

            $company = $body['data'] ?? [];

            return response()->json([
                'found' => true,
                'rc_number' => $company['rc_number'] ?? null,
                'entity_name' => $company['company_name'] ?? null,
                'entity_type' => $company['company_type'] ?? null,
                'status' => $company['company_status'] ?? null,
                'address' => $company['company_address'] ?? null,
                'branch_address' => $company['branchAddress'] ?? null,
                'state' => $company['state'] ?? null,
                'city' => $company['city'] ?? null,
                'lga' => $company['lga'] ?? null,
                'registration_date' => $company['registrationDate'] ?? null,
                'email' => $company['email_address'] ?? null,
                'directors' => $company['directors'] ?? [],
                'reference' => $body['verification']['reference'] ?? null,
            ]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Unable to reach the Prembly CAC API right now.',
            ], 502);
        }
    }

    protected function normalize(string $value): string
    {
        return preg_replace('/\s+/', ' ', mb_strtolower(trim($value)));
    }
}