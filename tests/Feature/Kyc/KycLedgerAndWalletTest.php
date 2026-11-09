<?php

namespace Tests\Feature\Kyc;

use App\Models\CacNameSearchSetting;
use App\Models\CacProviderWalletEntry;
use App\Models\CacProviderWalletReconciliation;
use App\Models\KycVerification;
use App\Support\Accounting;
use App\Support\CacWallets;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Support\Facades\Http;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Successful BVN / NIN calls are priced, booked on the ledger as an API
 * expense and drawn from the Interswitch wallet, which can then be
 * reconciled with the balance the provider shows.
 */
class KycLedgerAndWalletTest extends AdvisorPortalTestCase
{
    private const BVN = '22222222226';

    protected function setUp(): void
    {
        parent::setUp();

        config()->set('kyc.reuse_hours', 24);
        config()->set('kyc.throttle_per_minute', 20);
        CacNameSearchSetting::current()->update(['kyc_call_prices' => ['bvn' => 50, 'nin' => 40]]);
        config()->set('kyc.billable_statuses', ['verified']);
        config()->set('kyc.interswitch', [
            'environment' => 'sandbox',
            'client_id' => 'IKIA-test',
            'client_secret' => 'secret',
            'passport_base_url' => null,
            'base_url' => null,
            'auth_mode' => 'passport',
            'bvn' => ['path' => '/api/v1/identity/bvn', 'method' => 'POST', 'param' => 'bvn'],
            'nin' => ['path' => '/api/v1/identity/nin', 'method' => 'POST', 'param' => 'nin'],
        ]);
    }

    private function fakeProvider(array $body = [], int $status = 200): void
    {
        // Fresh client each time: a second Http::fake() in the same test
        // would otherwise lose to the first one's stubs.
        Http::swap(new HttpFactory());
        Http::fake([
            'sandbox.interswitchng.com/passport/oauth/token' => Http::response(['access_token' => 'tok', 'expires_in' => 43199]),
            'sandbox.interswitchng.com/api/v1/identity/*' => Http::response($body ?: ['data' => ['firstName' => 'Ada', 'lastName' => 'Obi']], $status),
        ]);
    }

    private function lookup(array $overrides = [])
    {
        return $this->actingAs($this->makeUser('staff'))
            ->post(route('admin.kyc-verifications.lookup'), array_merge(['type' => 'bvn', 'identifier' => self::BVN, 'consent' => true], $overrides));
    }

    private function ledger(): Accounting
    {
        return new Accounting(CarbonImmutable::today()->startOfYear(), CarbonImmutable::today());
    }

    public function test_a_successful_lookup_is_priced_and_booked_as_an_api_expense(): void
    {
        $this->fakeProvider();

        $this->lookup()->assertRedirect();

        $this->assertSame('50.00', KycVerification::firstOrFail()->cost);

        $entry = $this->ledger()->entries('expense')->firstWhere('source', 'kyc_verification');
        $this->assertNotNull($entry);
        $this->assertSame(50.0, $entry['amount']);
        $this->assertSame(Accounting::API_CATEGORY, $entry['category']);
        $this->assertSame('out', $entry['direction']);
    }

    public function test_failed_not_found_and_reused_lookups_are_not_billed(): void
    {
        $this->fakeProvider(['message' => 'down'], 500);
        $this->lookup();
        $this->assertNull(KycVerification::latest('id')->first()->cost);

        $this->fakeProvider(['message' => 'Record not found'], 404);
        $this->lookup();
        $this->assertNull(KycVerification::latest('id')->first()->cost);

        $this->fakeProvider();
        $this->lookup();                     // billed
        $this->lookup();                     // reused, no second API call
        $this->assertSame(1, KycVerification::whereNotNull('cost')->count());
        $this->assertSame(50.0, (float) KycVerification::sum('cost'));
    }

    public function test_a_type_with_no_price_is_not_billed(): void
    {
        CacNameSearchSetting::current()->update(['kyc_call_prices' => null]);
        $this->fakeProvider();

        $this->lookup();

        $this->assertNull(KycVerification::firstOrFail()->cost);
        $this->assertNull($this->ledger()->entries('expense')->firstWhere('source', 'kyc_verification'));
    }

    public function test_billed_lookups_draw_down_the_interswitch_wallet(): void
    {
        CacProviderWalletEntry::create(['provider' => 'interswitch', 'type' => 'topup', 'amount' => 1000, 'funded_at' => now()->toDateString()]);
        $this->fakeProvider();

        $this->lookup();

        $wallet = CacWallets::forProvider('interswitch');
        $this->assertSame(50.0, $wallet['spent']);
        $this->assertSame(950.0, $wallet['balance']);
    }

    public function test_reconciling_records_the_variance_and_can_post_a_correction(): void
    {
        CacProviderWalletEntry::create(['provider' => 'interswitch', 'type' => 'topup', 'amount' => 1000, 'funded_at' => now()->toDateString()]);
        $this->fakeProvider();
        $this->lookup(); // books say 950
        $admin = $this->makeUser('admin');

        // Compare only.
        $this->actingAs($admin)->post(route('admin.cac-name-searches.wallet.reconcile'), [
            'provider' => 'interswitch',
            'provider_balance' => 900,
        ])->assertRedirect();

        $first = CacProviderWalletReconciliation::firstOrFail();
        $this->assertSame('950.00', $first->ledger_balance);
        $this->assertSame('900.00', $first->provider_balance);
        $this->assertSame('50.00', $first->variance);
        $this->assertNull($first->adjustment_entry_id);
        $this->assertSame(950.0, CacWallets::forProvider('interswitch')['balance']);

        // Compare and correct: the books now agree with the provider.
        $this->actingAs($admin)->post(route('admin.cac-name-searches.wallet.reconcile'), [
            'provider' => 'interswitch',
            'provider_balance' => 900,
            'adjust' => true,
        ])->assertRedirect();

        $this->assertSame(900.0, CacWallets::forProvider('interswitch')['balance']);
        $this->assertNotNull(CacProviderWalletReconciliation::latest('id')->first()->adjustment_entry_id);

        // A matching balance needs no correction.
        $this->actingAs($admin)->post(route('admin.cac-name-searches.wallet.reconcile'), [
            'provider' => 'interswitch',
            'provider_balance' => 900,
            'adjust' => true,
        ]);
        $latest = CacProviderWalletReconciliation::latest('id')->first();
        $this->assertSame('0.00', $latest->variance);
        $this->assertNull($latest->adjustment_entry_id);
    }

    public function test_an_untracked_wallet_cannot_be_reconciled(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.cac-name-searches.wallet.reconcile'), ['provider' => 'mono', 'provider_balance' => 500])
            ->assertSessionHasErrors('provider_balance');

        $this->assertSame(0, CacProviderWalletReconciliation::count());
    }

    public function test_admin_sets_the_prices_and_can_backfill_past_lookups(): void
    {
        CacNameSearchSetting::current()->update(['kyc_call_prices' => null]);
        $this->fakeProvider();
        $this->lookup();
        $this->assertNull(KycVerification::firstOrFail()->cost);

        $this->actingAs($this->makeUser('admin'))->patch(route('admin.kyc-verifications.update-settings'), [
            'prices' => ['bvn' => '75', 'nin' => ''],
            'wallet_provider' => 'interswitch',
            'backfill' => true,
        ])->assertRedirect();

        $this->assertEquals(['bvn' => 75.0], CacNameSearchSetting::current()->kyc_call_prices);
        $this->assertSame('75.00', KycVerification::firstOrFail()->cost);
    }

    public function test_staff_without_the_module_cannot_change_the_prices(): void
    {
        $this->actingAs($this->makeUser('vendor'))
            ->patch(route('admin.kyc-verifications.update-settings'), ['prices' => ['bvn' => 10], 'wallet_provider' => 'interswitch'])
            ->assertForbidden();
    }

    public function test_an_advisor_cannot_change_the_settings_or_see_them(): void
    {
        $advisor = $this->makeAdvisor()->user;

        $this->actingAs($advisor)
            ->patch(route('admin.kyc-verifications.update-settings'), ['prices' => ['bvn' => 10], 'wallet_provider' => 'interswitch'])
            ->assertForbidden();

        $this->assertSame(['bvn' => 50.0, 'nin' => 40.0], array_map('floatval', CacNameSearchSetting::current()->fresh()->kyc_call_prices));
        $this->actingAs($advisor)->get(route('admin.kyc-verifications.index'))
            ->assertInertia(fn ($page) => $page->where('settings', null));
    }

    public function test_the_page_hands_admin_the_current_settings(): void
    {
        CacNameSearchSetting::current()->update(['kyc_call_prices' => ['bvn' => 50], 'kyc_wallet_provider' => 'mono']);

        $this->actingAs($this->makeUser('admin'))->get(route('admin.kyc-verifications.index'))
            ->assertInertia(fn ($page) => $page
                ->where('settings.prices.bvn', 50)
                ->where('settings.wallet_provider', 'mono'));
    }

    public function test_the_wallet_bvn_and_nin_draw_from_is_chosen_in_settings(): void
    {
        CacProviderWalletEntry::create(['provider' => 'interswitch', 'type' => 'topup', 'amount' => 1000, 'funded_at' => now()->toDateString()]);
        CacProviderWalletEntry::create(['provider' => 'mono', 'type' => 'topup', 'amount' => 1000, 'funded_at' => now()->toDateString()]);

        $this->actingAs($this->makeUser('admin'))->patch(route('admin.kyc-verifications.update-settings'), [
            'prices' => ['bvn' => '50', 'nin' => '40'],
            'wallet_provider' => 'mono',
        ])->assertRedirect();

        $this->fakeProvider();
        $this->lookup();

        $this->assertSame(1000.0, CacWallets::forProvider('interswitch')['balance']);
        $this->assertSame(950.0, CacWallets::forProvider('mono')['balance']);
    }

    public function test_an_unknown_wallet_is_rejected_and_the_default_is_interswitch(): void
    {
        $this->assertSame('interswitch', CacWallets::kycProvider());

        $this->actingAs($this->makeUser('admin'))
            ->patch(route('admin.kyc-verifications.update-settings'), ['prices' => ['bvn' => 50], 'wallet_provider' => 'nope'])
            ->assertSessionHasErrors('wallet_provider');
    }
}
