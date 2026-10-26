<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\CacNameSearchSetting;
use App\Models\Client;
use App\Models\KycVerification;
use App\Services\InterswitchIdentityService;
use App\Support\AdvisorClients;
use App\Support\CacWallets;
use App\Support\Kyc;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Internal KYC checks (BVN / NIN / TIN) for admin, staff and advisors.
 *
 *   BVN, NIN  looked up through Interswitch (InterswitchIdentityService).
 *   TIN       no free API exists, so staff run the free JTB portal check and
 *             record what they saw (recordTin). The page offers an offline
 *             format check, a link to the portal and the recording form.
 *
 * Visibility: admin and staff see every check; an advisor (role `agent`)
 * sees only the checks they ran themselves, and can only attach a check to
 * one of their own clients (AdvisorClients). This is deliberate — the
 * results hold personal data, and the ModuleSeeder note about advisors not
 * getting company-wide modules applies here too.
 *
 * The full number is never stored (masked + keyed hash only) and the
 * provider's details are encrypted at rest — see KycVerification.
 */
class KycVerificationController extends Controller
{
    private const STATUSES = [
        KycVerification::STATUS_VERIFIED,
        KycVerification::STATUS_NOT_FOUND,
        KycVerification::STATUS_FAILED,
        KycVerification::STATUS_MANUAL_VALID,
        KycVerification::STATUS_MANUAL_INVALID,
    ];

    private const PER_PAGE = 15;

    public function index(Request $request, InterswitchIdentityService $interswitch): Response
    {
        $user = $request->user();
        $filters = $request->only(['type', 'status', 'search', 'from', 'to']);

        $base = $this->scoped($user);
        $query = (clone $base)->with(['user:id,name', 'client:id,reference,name']);

        if (in_array($filters['type'] ?? null, Kyc::TYPES, true)) {
            $query->where('type', $filters['type']);
        }

        if (in_array($filters['status'] ?? null, self::STATUSES, true)) {
            $query->where('status', $filters['status']);
        }

        if ($term = trim((string) ($filters['search'] ?? ''))) {
            $query->where(fn (Builder $q) => $q
                ->where('identifier_masked', 'like', '%'.$term.'%')
                ->orWhereHas('client', fn (Builder $c) => $c
                    ->where('name', 'like', '%'.$term.'%')
                    ->orWhere('reference', 'like', '%'.$term.'%')));
        }

        foreach (['from' => '>=', 'to' => '<='] as $key => $operator) {
            $date = $filters[$key] ?? null;

            if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
                $query->whereDate('created_at', $operator, $date);
            }
        }

        $verifications = $query->latest('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString()
            ->through(fn (KycVerification $v) => $this->row($v));

        $selected = null;
        if ($viewId = $request->integer('view')) {
            $found = (clone $base)->with(['user:id,name', 'client:id,reference,name'])->find($viewId);
            $selected = $found ? $this->detail($found) : null;
        }

        return Inertia::render('admin/kyc-verifications/Index', [
            'verifications' => $verifications,
            'filters' => $filters,
            'selected' => $selected,
            'stats' => [
                'total' => (clone $base)->count(),
                'positive' => (clone $base)->whereIn('status', [KycVerification::STATUS_VERIFIED, KycVerification::STATUS_MANUAL_VALID])->count(),
                'not_found' => (clone $base)->whereIn('status', [KycVerification::STATUS_NOT_FOUND, KycVerification::STATUS_MANUAL_INVALID])->count(),
                'failed' => (clone $base)->where('status', KycVerification::STATUS_FAILED)->count(),
            ],
            'scope' => $this->isAdvisor($user) ? 'mine' : 'all',
            'provider' => [
                'configured' => $interswitch->isConfigured(),
                'bvn' => $interswitch->supports('bvn'),
                'nin' => $interswitch->supports('nin'),
            ],
            'tinPortalUrl' => (string) config('kyc.tin.portal_url'),
            'canLinkClients' => ! $this->isAdvisor($user) || $user->advisor !== null,
            'canRun' => $this->canRun($user),
            'settings' => $this->canManageSettings($user) ? $this->settings() : null,
        ]);
    }

    /**
     * Price per successful BVN / NIN call and the prepaid wallet those calls
     * draw from. New lookups are priced from this; `backfill` also prices past
     * successful, non-reused lookups that have no cost yet so they reach the
     * ledger and the wallet. Admin / staff only — advisors never see money settings.
     */
    public function updateSettings(Request $request): RedirectResponse
    {
        abort_unless($this->canManageSettings($request->user()), 403);

        $validated = $request->validate([
            'prices' => ['required', 'array'],
            'prices.*' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'wallet_provider' => ['required', Rule::in(CacWallets::PROVIDERS)],
            'backfill' => ['sometimes', 'boolean'],
        ]);

        $prices = [];
        foreach (Kyc::LOOKUP_TYPES as $type) {
            $price = $validated['prices'][$type] ?? null;

            if ($price !== null && $price !== '' && (float) $price > 0) {
                $prices[$type] = round((float) $price, 2);
            }
        }

        CacNameSearchSetting::current()->update([
            'kyc_call_prices' => $prices ?: null,
            'kyc_wallet_provider' => $validated['wallet_provider'],
        ]);

        if ($request->boolean('backfill')) {
            foreach ($prices as $type => $price) {
                KycVerification::query()
                    ->where('type', $type)
                    ->where('provider', KycVerification::PROVIDER_INTERSWITCH)
                    ->whereIn('status', (array) config('kyc.billable_statuses', ['verified']))
                    ->where('reused', false)
                    ->whereNull('cost')
                    ->update(['cost' => $price]);
            }
        }

        CacWallets::syncAll();

        return back();
    }

    /** @return array{prices: array<string, float>, wallet_provider: string} */
    private function settings(): array
    {
        $settings = CacNameSearchSetting::current();

        return [
            'prices' => $settings->kyc_call_prices ?? [],
            'wallet_provider' => $settings->kycWalletProvider(),
        ];
    }

    private function canManageSettings($user): bool
    {
        return $user !== null && ! $this->isAdvisor($user);
    }

    /** BVN / NIN lookup through Interswitch. */
    public function lookup(Request $request, InterswitchIdentityService $interswitch): RedirectResponse
    {
        $user = $request->user();
        $this->ensureCanRun($user);

        $validated = $request->validate([
            'type' => ['required', Rule::in(['bvn', 'nin'])],
            'identifier' => ['required', 'string', 'max:32'],
            'first_name' => ['nullable', 'string', 'max:100'],
            'last_name' => ['nullable', 'string', 'max:100'],
            'date_of_birth' => ['nullable', 'string', 'max:20', $this->dateRule()],
            'client_reference' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:500'],
            'fresh' => ['sometimes', 'boolean'],
            'consent' => ['accepted'],
        ], [
            'consent.accepted' => 'Confirm that the person has consented to this check.',
        ]);

        $type = $validated['type'];
        $number = Kyc::normalise($type, $validated['identifier']);

        if (! Kyc::hasValidShape($type, $number)) {
            throw ValidationException::withMessages([
                'identifier' => 'A '.Kyc::LABELS[$type].' is exactly 11 digits.',
            ]);
        }

        $client = $this->resolveClient($user, $validated['client_reference'] ?? null);
        $hash = Kyc::hash($type, $number);

        $previous = $this->reusable($type, $hash, (bool) ($validated['fresh'] ?? false));

        if ($previous) {
            $outcome = [
                'outcome' => KycVerification::STATUS_VERIFIED,
                'details' => $previous->result ?? [],
                'http_status' => null,
                'raw' => $previous->raw_response,
                'message' => 'Reused the result from a check on '.$previous->created_at->format('j M Y, g:i a').' — no new API call was made.',
            ];
        } else {
            $limit = max(1, (int) config('kyc.throttle_per_minute', 20));

            if (! RateLimiter::attempt("kyc-lookup:{$user->id}", $limit, fn () => true, 60)) {
                throw ValidationException::withMessages([
                    'identifier' => 'Too many lookups in the last minute. Wait a moment and try again.',
                ]);
            }

            $outcome = $interswitch->lookup($type, $number);
        }

        $details = $outcome['details'];
        $verified = $outcome['outcome'] === KycVerification::STATUS_VERIFIED;

        $submitted = array_filter([
            'first_name' => $validated['first_name'] ?? null,
            'last_name' => $validated['last_name'] ?? null,
            'date_of_birth' => $validated['date_of_birth'] ?? null,
        ], fn ($v) => $v !== null && $v !== '');

        $record = KycVerification::create([
            'type' => $type,
            'identifier_masked' => Kyc::mask($number),
            'identifier_hash' => $hash,
            'status' => $outcome['outcome'],
            'provider' => KycVerification::PROVIDER_INTERSWITCH,
            'user_id' => $user->id,
            'client_id' => $client?->id,
            'submitted' => $submitted ?: null,
            'result' => $details ?: null,
            'raw_response' => $outcome['raw'] ?? null,
            'matches' => $verified && $details ? [
                'name' => Kyc::matchName($submitted['first_name'] ?? null, $submitted['last_name'] ?? null, $details),
                'dob' => Kyc::matchDob($submitted['date_of_birth'] ?? null, $details['date_of_birth'] ?? null),
            ] : null,
            'message' => $outcome['message'],
            'http_status' => $outcome['http_status'],
            'cost' => $previous ? null : Kyc::callCost($type, $outcome['outcome']),
            'reused' => (bool) $previous,
            'consent_confirmed_at' => now(),
            'notes' => $validated['notes'] ?? null,
        ]);

        // A billed call may have just drawn the wallet down to the low-balance threshold.
        if ($record->cost !== null) {
            CacWallets::sync(CacWallets::kycProvider());
        }

        return redirect()->route('admin.kyc-verifications.index', ['view' => $record->id]);
    }

    /**
     * Records the outcome of a TIN check the operator ran on the free JTB
     * portal. Nothing is sent to any API from here — the server only
     * checks the TIN's shape and stores what the operator reports.
     */
    public function recordTin(Request $request): RedirectResponse
    {
        $user = $request->user();
        $this->ensureCanRun($user);

        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:32'],
            'outcome' => ['required', Rule::in(['valid', 'invalid'])],
            'registered_name' => ['nullable', 'string', 'max:150'],
            'expected_name' => ['nullable', 'string', 'max:150'],
            'client_reference' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $tin = Kyc::normalise('tin', $validated['identifier']);

        if (! Kyc::hasValidShape('tin', $tin)) {
            throw ValidationException::withMessages([
                'identifier' => 'Enter the TIN using digits (and a dash for the older 8-4 format).',
            ]);
        }

        $client = $this->resolveClient($user, $validated['client_reference'] ?? null);
        $format = Kyc::tinFormat($tin);
        $valid = $validated['outcome'] === 'valid';
        $registeredName = $validated['registered_name'] ?? null;
        $expectedName = $validated['expected_name'] ?? $client?->name;

        $record = KycVerification::create([
            'type' => 'tin',
            'identifier_masked' => Kyc::mask($tin),
            'identifier_hash' => Kyc::hash('tin', $tin),
            'status' => $valid ? KycVerification::STATUS_MANUAL_VALID : KycVerification::STATUS_MANUAL_INVALID,
            'provider' => KycVerification::PROVIDER_JTB_PORTAL,
            'user_id' => $user->id,
            'client_id' => $client?->id,
            'submitted' => array_filter(['expected_name' => $expectedName]) ?: null,
            'result' => array_filter(['registered_name' => $registeredName, 'format' => $format['kind']]),
            // No API behind a TIN check: keep the portal report as a JSON snapshot.
            'raw_response' => [
                'source' => 'jtb_portal',
                'outcome' => $valid ? 'valid' : 'invalid',
                'registered_name' => $registeredName,
                'expected_name' => $expectedName,
                'tin_format' => $format['kind'],
                'recorded_at' => now()->toIso8601String(),
            ],
            'matches' => ['name' => $valid ? Kyc::namesMatch($expectedName, $registeredName) : null, 'dob' => null],
            'message' => $format['ok'] ? null : $format['note'],
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->route('admin.kyc-verifications.index', ['view' => $record->id]);
    }

    private function isAdvisor(object $user): bool
    {
        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        return $role === UserRole::Agent->value;
    }

    /**
     * Each lookup can cost money and returns personal data, so an advisor
     * whose profile admin hasn't verified yet can read the page but not run
     * checks (same bar as being assigned work — Advisor::assignmentBlocker).
     */
    private function canRun(object $user): bool
    {
        return ! $this->isAdvisor($user) || $user->advisor?->verification_status === 'verified';
    }

    private function ensureCanRun(object $user): void
    {
        abort_unless($this->canRun($user), 403, 'Your advisor profile is still being reviewed.');
    }

    /** Admin/staff: everything. Advisor: only the checks they ran. */
    private function scoped(object $user): Builder
    {
        $query = KycVerification::query();

        return $this->isAdvisor($user) ? $query->where('user_id', $user->id) : $query;
    }

    /**
     * Resolves a client by reference (e.g. CLT-014). Advisors can only reach
     * their own clients; "not found" is the same answer either way so it
     * can't be used to probe for other advisors' clients.
     */
    private function resolveClient(object $user, ?string $reference): ?Client
    {
        $reference = trim((string) $reference);

        if ($reference === '') {
            return null;
        }

        if ($this->isAdvisor($user)) {
            $query = $user->advisor ? AdvisorClients::query($user->advisor) : Client::query()->whereRaw('1 = 0');
        } else {
            $query = Client::query();
        }

        $client = $query->where('reference', $reference)->first();

        if (! $client) {
            throw ValidationException::withMessages([
                'client_reference' => 'No client found with that reference.',
            ]);
        }

        return $client;
    }

    /** A recent positive Interswitch lookup of the same number, so it isn't paid for twice. */
    private function reusable(string $type, string $hash, bool $fresh): ?KycVerification
    {
        $hours = (int) config('kyc.reuse_hours', 24);

        if ($fresh || $hours <= 0) {
            return null;
        }

        return KycVerification::query()
            ->where('type', $type)
            ->where('identifier_hash', $hash)
            ->where('provider', KycVerification::PROVIDER_INTERSWITCH)
            ->where('status', KycVerification::STATUS_VERIFIED)
            ->where('reused', false)
            ->where('created_at', '>=', now()->subHours($hours))
            ->latest('id')
            ->first();
    }

    private function dateRule(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) {
            if ($value !== null && $value !== '' && Kyc::parseDate((string) $value) === null) {
                $fail('Use a date like 1990-04-23 or 23/04/1990.');
            }
        };
    }

    /** @return array<string, mixed> */
    private function row(KycVerification $v): array
    {
        return [
            'id' => $v->id,
            'type' => $v->type,
            'type_label' => KycVerification::label($v->type),
            'identifier_masked' => $v->identifier_masked,
            'status' => $v->status,
            'provider' => $v->provider,
            'reused' => $v->reused,
            'matches' => $v->matches,
            'message' => $v->message,
            'client' => $v->client ? ['id' => $v->client->id, 'reference' => $v->client->reference, 'name' => $v->client->name] : null,
            'by' => $v->user?->name,
            'created_at' => $v->created_at,
        ];
    }

    /** @return array<string, mixed> */
    private function detail(KycVerification $v): array
    {
        return $this->row($v) + [
            'result' => $v->result ? Kyc::scrub($v->result) : null,
            'raw_response' => $v->raw_response ? Kyc::scrub($v->raw_response) : null,
            'submitted' => $v->submitted,
            'http_status' => $v->http_status,
            'cost' => $v->cost !== null ? (float) $v->cost : null,
            'notes' => $v->notes,
            'consent_confirmed_at' => $v->consent_confirmed_at,
        ];
    }
}
