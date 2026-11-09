<?php

namespace App\Support;

use App\Models\CacNameSearch;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\Payment;
use App\Models\ServiceOrder;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * The free-search allowance on the public business-name search.
 *
 * Every visitor gets `services.cac_name_search.free_limit` (2) successful
 * searches. The allowance is per TRANSACTION, not for life: once the visitor
 * has PAID for something that includes a CAC registration (a package, or a
 * standalone registration service) AND that order carries a successful name
 * search, the count starts over and they get a fresh set of free searches for
 * their next name. An order with no verified search ("I already have a name")
 * doesn't reset it. The searches that led to the purchase don't count against
 * the new set; neither do the order wizard's own.
 * After the fresh set is used, the search closes again and they're offered the
 * packages once more — each completed registration buys the next two searches.
 *
 * Who a search belongs to: the `cac_visitor` cookie (a guest's browser) OR the
 * signed-in user, so logging in — or clearing cookies while logged in — can't
 * reset the count, and a guest's searches follow them to their new account.
 * It is not IP-based on purpose: mobile carriers and offices share IPs, and
 * we'd lock out strangers. The cost is that a guest who clears cookies gets
 * fresh searches — the endpoint stays throttled (10/min) either way.
 *
 * Only `source = 'public'` searches that SUCCEEDED count: a provider outage
 * (502) never burns someone's free search. The order wizard's searches
 * (`source = 'checkout'`) are exempt — blocking them would dead-end the very
 * purchase we're pushing guests towards — but are capped per day.
 */
class NameSearchQuota
{
    public const COOKIE = 'cac_visitor';

    private bool $resetAtLoaded = false;

    private ?CarbonInterface $resetAt = null;

    public function __construct(private readonly ?User $user, private readonly string $token)
    {
    }

    public static function forRequest(Request $request): self
    {
        $token = $request->cookie(self::COOKIE);

        if (! is_string($token) || ! Str::isUuid($token)) {
            $token = (string) Str::uuid();
        }

        return new self($request->user(), $token);
    }

    public function token(): string
    {
        return $this->token;
    }

    public function limit(): int
    {
        return max(0, (int) config('services.cac_name_search.free_limit', 2));
    }

    /**
     * When the free count last started over: the time of the client's most
     * recent SUCCESSFUL payment for a CAC registration that also carries a
     * successful name search — a package that includes a registration (its
     * engagement's cac_name_search_id) or a standalone registration service
     * (its order's details.cac_name_search_id). Null if there is none.
     *
     * Both halves are required: paying alone isn't enough, so an order placed
     * with "I already have a name" (no search recorded) doesn't reset it. The
     * linked search must itself be a succeeded + available one. Refunded
     * payments have status 'refunded', so a refund takes its reset back.
     */
    public function resetAt(): ?CarbonInterface
    {
        if ($this->resetAtLoaded) {
            return $this->resetAt;
        }

        $this->resetAtLoaded = true;
        $client = $this->user?->client;

        if ($client === null) {
            return null;
        }

        $slugs = Package::nameRegistrationServiceTypeSlugs();

        $payments = Payment::query()
            ->where('client_id', $client->id)
            ->where('status', 'success')
            ->where(function ($q) use ($slugs) {
                $q->whereHasMorph('payable', [Engagement::class], fn ($e) => $e
                    ->whereHas('package', fn ($p) => $p->withTrashed()->includingNameRegistration()))
                    ->orWhereHasMorph('payable', [ServiceOrder::class], fn ($o) => $o
                        ->whereHas('service', fn ($s) => $s
                            ->whereHas('serviceType', fn ($t) => $t->whereIn('slug', $slugs))));
            })
            ->with('payable')
            ->get(['id', 'paid_at', 'created_at', 'payable_type', 'payable_id']);

        $linked = $payments->mapWithKeys(fn (Payment $p) => [$p->id => $this->nameSearchIdOf($p->payable)])->filter();

        if ($linked->isEmpty()) {
            return null;
        }

        $valid = CacNameSearch::query()
            ->whereIn('id', $linked->unique()->all())
            ->where('succeeded', true)
            ->where('available', true)
            ->pluck('id')
            ->all();

        return $this->resetAt = $payments
            ->filter(fn (Payment $p) => in_array($linked[$p->id] ?? null, $valid, true))
            ->map(fn (Payment $p) => $p->paid_at ?? $p->created_at)
            ->max();
    }

    /** The name search recorded on an order, whichever kind of order it is. */
    private function nameSearchIdOf(mixed $payable): ?int
    {
        $id = match (true) {
            $payable instanceof Engagement => $payable->cac_name_search_id,
            $payable instanceof ServiceOrder => $payable->details['cac_name_search_id'] ?? null,
            default => null,
        };

        return $id ? (int) $id : null;
    }

    /** Free searches used since the count last started over. */
    public function used(): int
    {
        $query = $this->mine(CacNameSearch::query()->where('source', 'public'));

        if ($resetAt = $this->resetAt()) {
            $query->where('created_at', '>', $resetAt);
        }

        return $query->count();
    }

    public function remaining(): int
    {
        return max(0, $this->limit() - $this->used());
    }

    public function exhausted(): bool
    {
        return $this->used() >= $this->limit();
    }

    public function checkoutCapReached(): bool
    {
        $cap = (int) config('services.cac_name_search.checkout_daily_limit', 15);

        return $this->mine(CacNameSearch::query()->where('source', 'checkout'))
            ->where('created_at', '>=', now()->subDay())
            ->count() >= $cap;
    }

    /**
     * The packages to offer once the free searches are used up: active ones
     * that include name registration, featured first. Plain arrays — the
     * Package model's appended totals throw for an unpriced bundled service,
     * and this runs on a public endpoint.
     *
     * @return array<int, array{id:int,name:string,slug:string,tagline:?string,price:float,is_featured:bool}>
     */
    public function packages(int $limit = 3): array
    {
        return Package::query()
            ->active()
            ->includingNameRegistration()
            ->orderByDesc('is_featured')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->limit($limit)
            ->get(['id', 'name', 'slug', 'tagline', 'price', 'is_featured'])
            ->map(fn (Package $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'tagline' => $p->tagline,
                'price' => (float) $p->price,
                'is_featured' => (bool) $p->is_featured,
            ])->all();
    }

    /** Successful searches by this browser or this account. */
    private function mine($query)
    {
        return $query->where('succeeded', true)->where(function ($q) {
            $q->where('visitor_token', $this->token);

            if ($this->user) {
                $q->orWhere('user_id', $this->user->id);
            }
        });
    }
}
