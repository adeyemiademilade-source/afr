<?php

namespace Tests\Feature\AdvisorPortal;

use App\Contracts\CacNameSearchProvider;
use App\Models\CacNameSearch;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\Payment;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\ServiceType;
use App\Models\User;
use App\Support\NameSearchQuota;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * The free-search allowance on POST /cac-name-search: two free searches per
 * visitor, then the packages that include name registration are offered. The
 * allowance is per transaction — each PAID registration (package or service)
 * whose order carries a successful name search starts the count over, so the
 * next fresh name gets two free searches again.
 */
class CacNameSearchLimitTest extends AdvisorPortalTestCase
{
    private object $provider;

    private Package $offered;

    protected function setUp(): void
    {
        parent::setUp();

        $this->provider = new class implements CacNameSearchProvider {
            public int $calls = 0;
            public bool $fail = false;

            public function checkName(string $name, string $entityType): ?array
            {
                $this->calls++;

                return $this->fail ? null : ['available' => true, 'similar' => []];
            }

            public function lastApiResponse(): ?array
            {
                return ['status' => 200, 'body' => ['status' => true, 'data' => []]];
            }
        };
        $this->app->instance(CacNameSearchProvider::class, $this->provider);

        // A package that includes name registration — also what's offered
        // when someone runs out of free searches.
        $this->offered = $this->makePackage();
    }

    private function search(string $token, array $body = [], ?User $as = null)
    {
        $request = $as ? $this->actingAs($as) : $this;

        return $request
            ->withUnencryptedCookie(NameSearchQuota::COOKIE, $token)
            ->postJson(route('cac-name-search.store'), array_merge(['name' => 'Acme Ventures'], $body));
    }

    private function token(): string
    {
        return (string) Str::uuid();
    }

    private function exhaust(string $token, ?User $as = null): void
    {
        $this->search($token, [], $as)->assertOk();
        $this->search($token, [], $as)->assertOk();
    }

    /** A service whose type is a CAC registration (business name). */
    private function registrationService(): Service
    {
        $type = ServiceType::where('slug', 'business-name')->first()
            ?? Model::unguarded(fn () => ServiceType::create(['name' => 'Business Name', 'slug' => 'business-name']));
        $service = $this->makeService();
        $service->forceFill(['service_type_id' => $type->id])->save();

        return $service;
    }

    /** A succeeded, available name check — what a verified order points at. */
    private function nameSearch(User $user, array $attributes = []): CacNameSearch
    {
        return Model::unguarded(fn () => CacNameSearch::create(array_merge([
            'name' => 'Acme Ventures',
            'entity_type' => 'business-name',
            'available' => true,
            'similar' => [],
            'succeeded' => true,
            'user_id' => $user->id,
            'source' => 'checkout',
        ], $attributes)));
    }

    /**
     * The user pays for a package (an engagement) or a standalone service
     * (a service order). By default the order carries a successful name
     * search, like one placed through the wizard; pass $search = false for an
     * "I already have a name" order (no search), or an array to override the
     * linked search's columns. Time then moves on a second, so searches made
     * right afterwards are unambiguously "after" the transaction.
     */
    private function purchase(User $user, Package|Service|null $item = null, array $payment = [], bool|array $search = true): Payment
    {
        $item ??= $this->offered;
        $client = $user->client;
        $searchId = $search === false ? null : $this->nameSearch($user, is_array($search) ? $search : [])->id;

        $payable = $item instanceof Package
            ? Model::unguarded(fn () => Engagement::create([
                'client_id' => $client->id,
                'package_id' => $item->id,
                'cac_name_search_id' => $searchId,
            ]))
            : $this->makeOrder([
                'client_id' => $client->id,
                'service_id' => $item->id,
                'details' => $searchId ? ['cac_name_search_id' => $searchId] : null,
            ]);

        $record = Model::unguarded(fn () => Payment::create(array_merge([
            'client_id' => $client->id,
            'payable_type' => $payable::class,
            'payable_id' => $payable->id,
            'transaction_ref' => 'TEST-' . $this->next(),
            'amount' => '20000',
            'type' => 'full',
            'provider' => 'paystack',
            'status' => 'success',
            'paid_at' => now(),
        ], $payment)));

        $this->travel(1)->seconds();

        return $record;
    }

    public function test_a_guest_gets_two_free_searches_then_is_offered_packages(): void
    {
        $token = $this->token();

        $this->search($token)->assertOk()->assertJsonPath('free_searches_remaining', 1);

        // Diagnostic: the stored row must carry the cookie's token.
        $this->assertSame(
            [[$token, 'public', true]],
            \App\Models\CacNameSearch::all()->map(fn ($r) => [$r->visitor_token, $r->source, $r->succeeded])->all(),
            'The first search was not stored with the visitor cookie token'
        );

        $this->search($token)->assertOk()->assertJsonPath('free_searches_remaining', 0);

        $this->search($token)
            ->assertForbidden()
            ->assertJsonPath('code', 'free_limit_reached')
            ->assertJsonPath('limit', 2)
            ->assertJsonCount(1, 'packages')
            ->assertJsonPath('packages.0.slug', $this->offered->slug);

        // The refused request never reached the provider (each call costs money).
        $this->assertSame(2, $this->provider->calls);
    }

    public function test_the_browser_cookie_is_issued(): void
    {
        $this->postJson(route('cac-name-search.store'), ['name' => 'Acme Ventures'])
            ->assertOk()
            ->assertCookie(NameSearchQuota::COOKIE, null, false);
    }

    public function test_other_visitors_are_not_affected(): void
    {
        $this->exhaust($this->token());

        $this->search($this->token())->assertOk();
    }

    public function test_a_provider_outage_does_not_use_up_a_free_search(): void
    {
        $token = $this->token();

        $this->provider->fail = true;
        $this->search($token)->assertStatus(502);
        $this->search($token)->assertStatus(502);

        $this->provider->fail = false;
        $this->exhaust($token);
        $this->search($token)->assertForbidden();
    }

    public function test_a_signed_in_user_cannot_reset_the_count_by_clearing_cookies(): void
    {
        $user = $this->makeClient()->user;

        $this->exhaust($this->token(), $user);

        $this->search($this->token(), [], $user)->assertForbidden();
    }

    public function test_a_guests_searches_follow_them_to_their_new_account(): void
    {
        $token = $this->token();
        $this->exhaust($token);

        $this->search($token, [], $this->makeClient()->user)->assertForbidden();
    }

    public function test_the_order_wizards_search_is_not_blocked_and_does_not_use_free_searches(): void
    {
        $token = $this->token();
        $this->exhaust($token);

        $this->search($token, ['context' => 'checkout'])
            ->assertOk()
            ->assertJsonPath('free_searches_remaining', null);

        // ...and a fresh visitor's free searches are untouched by wizard use.
        $other = $this->token();
        $this->search($other, ['context' => 'checkout'])->assertOk();
        $this->search($other)->assertOk()->assertJsonPath('free_searches_remaining', 1);
    }

    public function test_the_wizards_search_is_capped_per_day(): void
    {
        config(['services.cac_name_search.checkout_daily_limit' => 2]);
        $token = $this->token();

        $this->search($token, ['context' => 'checkout'])->assertOk();
        $this->search($token, ['context' => 'checkout'])->assertOk();
        $this->search($token, ['context' => 'checkout'])
            ->assertStatus(429)
            ->assertJsonPath('code', 'checkout_limit_reached');
    }

    public function test_a_paid_registration_package_starts_the_count_over(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);
        $this->search($token, [], $user)->assertForbidden();

        $this->purchase($user);

        // Two fresh searches — the ones that led to the purchase don't count...
        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 1);
        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 0);

        // ...and then it closes again: it is NOT unlimited.
        $this->search($token, [], $user)->assertForbidden()->assertJsonPath('code', 'free_limit_reached');
    }

    public function test_a_paid_standalone_registration_service_starts_the_count_over(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        $this->purchase($user, $this->registrationService());

        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 1);
    }

    public function test_every_paid_registration_starts_the_count_over_again(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();

        foreach ([1, 2] as $_) {
            $this->exhaust($token, $user);
            $this->search($token, [], $user)->assertForbidden();

            $this->purchase($user);
        }

        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 1);
    }

    public function test_searches_made_before_the_payment_never_count_against_the_new_allowance(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();

        // One free search used, then the registration is bought...
        $this->search($token, [], $user)->assertOk();
        $this->purchase($user);

        // ...so both of the next searches are free (not just the one left).
        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 1);
        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 0);
        $this->search($token, [], $user)->assertForbidden();
    }

    public function test_a_payment_that_has_not_succeeded_does_not_start_the_count_over(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        $this->purchase($user, null, ['status' => 'pending', 'paid_at' => null]);

        $this->search($token, [], $user)->assertForbidden();
    }

    public function test_a_refunded_payment_does_not_start_the_count_over(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        $this->purchase($user, null, ['status' => 'refunded']);

        $this->search($token, [], $user)->assertForbidden();
    }

    public function test_paying_for_something_without_name_registration_does_not_start_the_count_over(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        $branding = Model::unguarded(fn () => Package::create([
            'service_type' => 'branding',
            'name' => 'Branding Pack',
            'slug' => 'branding-pack',
            'price' => '15000',
        ]));
        $this->purchase($user, $branding);
        $this->purchase($user, $this->makeService());

        $this->search($token, [], $user)->assertForbidden();
    }

    public function test_a_bundle_that_includes_a_registration_service_counts(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        $bundle = Model::unguarded(fn () => Package::create([
            'service_type' => 'branding',
            'name' => 'Startup Bundle',
            'slug' => 'startup-bundle',
            'price' => '50000',
        ]));
        $bundle->services()->attach($this->registrationService()->id, ['quantity' => 1, 'sort_order' => 0]);

        $this->purchase($user, $bundle);

        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 1);
    }

    public function test_a_package_ordered_with_an_existing_name_does_not_start_the_count_over(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        // Paid in full, but with "I already have a name": no search on the order.
        $this->purchase($user, null, [], false);

        $this->search($token, [], $user)->assertForbidden();
    }

    public function test_a_service_ordered_with_an_existing_name_does_not_start_the_count_over(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        $this->purchase($user, $this->registrationService(), [], false);

        $this->search($token, [], $user)->assertForbidden();
    }

    public function test_the_name_search_on_the_order_must_itself_be_a_successful_available_one(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        // A "taken" name, and a check that never got an answer from CAC.
        $this->purchase($user, null, [], ['available' => false]);
        $this->purchase($user, $this->registrationService(), [], ['succeeded' => false, 'available' => null]);

        $this->search($token, [], $user)->assertForbidden();
    }

    public function test_only_the_order_with_a_name_search_counts_when_there_are_several(): void
    {
        $user = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $user);

        $this->purchase($user, null, [], false);          // existing name — no reset
        $this->search($token, [], $user)->assertForbidden();

        $this->purchase($user);                           // searched + paid — reset
        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 1);
    }

    public function test_a_service_ordered_through_the_wizard_records_its_name_search_and_then_resets_the_count(): void
    {
        $user = $this->makeClient()->user;
        $service = $this->registrationService();
        $token = $this->token();
        $this->exhaust($token, $user);

        // The wizard ran a check as a guest (user_id null), then submitted the order.
        $check = $this->nameSearch($user, ['user_id' => null]);

        $this->actingAs($user)
            ->post(route('portal.services.store'), [
                'service_id' => $service->id,
                'answers' => ['proposed_name' => 'Acme Ventures'],
                'cac_name_search_id' => $check->id,
            ])
            ->assertRedirect();

        $order = ServiceOrder::where('service_id', $service->id)->firstOrFail();
        $this->assertSame($check->id, $order->details['cac_name_search_id']);
        $this->assertSame($user->id, $check->fresh()->user_id, 'the guest search is claimed by the buyer');

        // Ordered but not yet paid: nothing changes.
        $this->search($token, [], $user)->assertForbidden();

        // Paid: the allowance starts over.
        Model::unguarded(fn () => Payment::create([
            'client_id' => $user->client->id,
            'payable_type' => $order::class,
            'payable_id' => $order->id,
            'transaction_ref' => 'TEST-' . $this->next(),
            'amount' => '5000',
            'type' => 'full',
            'provider' => 'paystack',
            'status' => 'success',
            'paid_at' => now(),
        ]));
        $this->travel(1)->seconds();

        $this->search($token, [], $user)->assertOk()->assertJsonPath('free_searches_remaining', 1);
    }

    public function test_a_service_order_does_not_record_a_search_that_does_not_check_out(): void
    {
        $user = $this->makeClient()->user;
        $service = $this->registrationService();

        $cases = [
            'a different name' => $this->nameSearch($user, ['name' => 'Some Other Name']),
            'a taken name' => $this->nameSearch($user, ['available' => false]),
            'the wrong entity type' => $this->nameSearch($user, ['entity_type' => 'private-ltd']),
            'someone else\'s check' => $this->nameSearch($this->makeClient()->user),
            'a stale check' => tap($this->nameSearch($user), fn ($c) => $c->forceFill(['created_at' => now()->subHours(3)])->save()),
        ];

        foreach ($cases as $why => $check) {
            $this->actingAs($user)
                ->post(route('portal.services.store'), [
                    'service_id' => $service->id,
                    'answers' => ['proposed_name' => 'Acme Ventures'],
                    'cac_name_search_id' => $check->id,
                ])
                ->assertRedirect();
        }

        // The orders still go through — they just carry no verified search.
        $orders = ServiceOrder::where('service_id', $service->id)->get();
        $this->assertCount(count($cases), $orders);
        foreach ($orders as $order) {
            $this->assertArrayNotHasKey('cac_name_search_id', $order->details ?? []);
        }
    }

    public function test_someone_elses_purchase_does_not_start_my_count_over(): void
    {
        $me = $this->makeClient()->user;
        $token = $this->token();
        $this->exhaust($token, $me);

        $this->purchase($this->makeClient()->user);

        $this->search($token, [], $me)->assertForbidden();
    }

    public function test_only_active_registration_packages_are_offered(): void
    {
        Model::unguarded(fn () => Package::create([
            'service_type' => 'private_ltd',
            'name' => 'Hidden Ltd',
            'slug' => 'hidden-ltd',
            'price' => '90000',
            'is_active' => false,
        ]));
        Model::unguarded(fn () => Package::create([
            'service_type' => 'branding',
            'name' => 'Branding Pack',
            'slug' => 'branding-pack',
            'price' => '15000',
        ]));

        $token = $this->token();
        $this->exhaust($token);

        $this->search($token)
            ->assertForbidden()
            ->assertJsonCount(1, 'packages')
            ->assertJsonPath('packages.0.slug', $this->offered->slug);
    }
}
