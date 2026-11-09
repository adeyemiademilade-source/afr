<?php

namespace Tests\Feature\Kyc;

use App\Models\KycVerification;
use App\Support\Kyc;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * /admin/kyc-verifications — BVN/NIN lookups through Interswitch and TIN
 * checks recorded from the free JTB portal. Admin and staff see everything;
 * an advisor only sees (and can only link) their own.
 */
class KycVerificationPageTest extends AdvisorPortalTestCase
{
    private const BVN = '22222222226';

    protected function setUp(): void
    {
        parent::setUp();

        config()->set('kyc.reuse_hours', 24);
        config()->set('kyc.throttle_per_minute', 20);
        config()->set('kyc.interswitch', [
            'environment' => 'sandbox',
            'client_id' => 'IKIA-test',
            'client_secret' => 'secret',
            'passport_base_url' => null,
            'base_url' => null,
            'bvn' => ['path' => '/api/v1/identity/bvn', 'method' => 'POST', 'param' => 'bvn'],
            'nin' => ['path' => '/api/v1/identity/nin', 'method' => 'POST', 'param' => 'nin'],
        ]);
    }

    private function fakeProvider(array $status = [], int $httpStatus = 200): void
    {
        Http::fake([
            'sandbox.interswitchng.com/passport/oauth/token' => Http::response(['access_token' => 'tok', 'expires_in' => 43199]),
            'sandbox.interswitchng.com/api/v1/identity/*' => Http::response($status ?: ['data' => [
                'firstName' => 'Ada',
                'lastName' => 'Obi',
                'dateOfBirth' => '1990-04-23',
                'phoneNumber' => '08012345678',
            ]], $httpStatus),
        ]);
    }

    private function lookupPayload(array $overrides = []): array
    {
        return array_merge(['type' => 'bvn', 'identifier' => self::BVN, 'consent' => true], $overrides);
    }

    private function makeCheck(int $userId, array $attributes = []): KycVerification
    {
        return KycVerification::create(array_merge([
            'type' => 'bvn',
            'identifier_masked' => '*******2226',
            'identifier_hash' => Kyc::hash('bvn', self::BVN),
            'status' => 'verified',
            'provider' => 'interswitch',
            'user_id' => $userId,
        ], $attributes));
    }

    public function test_admin_staff_and_advisor_can_open_the_page(): void
    {
        foreach (['admin', 'staff'] as $role) {
            $this->actingAs($this->makeUser($role))
                ->get(route('admin.kyc-verifications.index'))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('admin/kyc-verifications/Index')
                    ->where('scope', 'all')
                    ->where('provider.configured', true)
                );
        }

        $this->actingAs($this->makeAdvisor()->user)
            ->get(route('admin.kyc-verifications.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'mine'));
    }

    public function test_vendors_and_clients_cannot_reach_it(): void
    {
        $this->actingAs($this->makeUser('vendor'))
            ->get(route('admin.kyc-verifications.index'))
            ->assertForbidden();

        $this->actingAs($this->makeUser('client'))
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload())
            ->assertStatus(403);

        $this->assertSame(0, KycVerification::count());
    }

    public function test_a_lookup_keeps_only_a_masked_number_and_encrypts_the_details(): void
    {
        $this->fakeProvider();
        $staff = $this->makeUser('staff');

        $response = $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload([
            'first_name' => 'Ada',
            'last_name' => 'Obi',
            'date_of_birth' => '1990-04-23',
        ]));

        $record = KycVerification::firstOrFail();
        $response->assertRedirect(route('admin.kyc-verifications.index', ['view' => $record->id]));

        $this->assertSame('bvn', $record->type);
        $this->assertSame('*******2226', $record->identifier_masked);
        $this->assertSame('verified', $record->status);
        $this->assertSame($staff->id, $record->user_id);
        $this->assertSame(['name' => true, 'dob' => true], $record->matches);
        $this->assertSame('Ada', $record->result['first_name']);
        $this->assertNotNull($record->consent_confirmed_at);

        // What is actually in the table: no full number, no readable name.
        $raw = json_encode((array) DB::table('kyc_verifications')->first());
        $this->assertStringNotContainsString(self::BVN, $raw);
        $this->assertStringNotContainsString('Ada', $raw);
        $this->assertStringNotContainsString('08012345678', $raw);
    }

    public function test_the_selected_check_is_returned_with_its_details(): void
    {
        $this->fakeProvider();
        $staff = $this->makeUser('staff');

        $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload());
        $record = KycVerification::firstOrFail();

        $this->actingAs($staff)
            ->get(route('admin.kyc-verifications.index', ['view' => $record->id]))
            ->assertInertia(fn (Assert $page) => $page
                ->where('selected.id', $record->id)
                ->where('selected.result.last_name', 'Obi')
                ->where('selected.result.phone', '*******5678')
            );
    }

    public function test_consent_and_an_11_digit_number_are_required(): void
    {
        $this->fakeProvider();
        $staff = $this->makeUser('staff');

        $this->actingAs($staff)
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload(['consent' => false]))
            ->assertSessionHasErrors('consent');

        $this->actingAs($staff)
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload(['identifier' => '12345']))
            ->assertSessionHasErrors('identifier');

        $this->assertSame(0, KycVerification::count());
        Http::assertNothingSent();
    }

    public function test_a_recent_positive_result_is_reused_instead_of_paying_again(): void
    {
        $this->fakeProvider();
        $staff = $this->makeUser('staff');

        $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload());
        $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload(['identifier' => '222 2222 2226']));

        [$first, $second] = KycVerification::orderBy('id')->get()->all();

        $this->assertFalse($first->reused);
        $this->assertTrue($second->reused);
        $this->assertSame('Ada', $second->result['first_name']);
        // Passport token + one API call; the second lookup made no request.
        Http::assertSentCount(2);
    }

    public function test_fresh_forces_a_new_provider_call(): void
    {
        $this->fakeProvider();
        $staff = $this->makeUser('staff');

        $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload());
        $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload(['fresh' => true]));

        $this->assertFalse(KycVerification::orderByDesc('id')->first()->reused);
    }

    public function test_a_failed_lookup_is_logged_as_a_failure_not_a_verdict(): void
    {
        $this->fakeProvider(['message' => 'Insufficient wallet balance'], 500);

        $this->actingAs($this->makeUser('staff'))->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload());

        $record = KycVerification::firstOrFail();
        $this->assertSame('failed', $record->status);
        $this->assertSame('Insufficient wallet balance', $record->message);
        $this->assertNull($record->result);
    }

    public function test_a_failed_lookup_is_never_reused(): void
    {
        $this->fakeProvider(['message' => 'down'], 500);
        $staff = $this->makeUser('staff');

        $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload());
        $this->actingAs($staff)->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload());

        $this->assertSame(2, KycVerification::where('reused', false)->count());
    }

    public function test_an_advisor_sees_only_the_checks_they_ran(): void
    {
        $advisor = $this->makeAdvisor();
        $staff = $this->makeUser('staff');

        $mine = $this->makeCheck($advisor->user_id);
        $theirs = $this->makeCheck($staff->id);

        $this->actingAs($advisor->user)
            ->get(route('admin.kyc-verifications.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('verifications.data', 1)
                ->where('verifications.data.0.id', $mine->id)
                ->where('stats.total', 1)
            );

        $this->actingAs($advisor->user)
            ->get(route('admin.kyc-verifications.index', ['view' => $theirs->id]))
            ->assertInertia(fn (Assert $page) => $page->where('selected', null));

        $this->actingAs($staff)
            ->get(route('admin.kyc-verifications.index'))
            ->assertInertia(fn (Assert $page) => $page->has('verifications.data', 2));
    }

    public function test_an_advisor_still_under_review_can_see_the_page_but_not_run_checks(): void
    {
        $this->fakeProvider();
        $pending = $this->makeAdvisor(['verification_status' => 'pending']);

        $this->actingAs($pending->user)
            ->get(route('admin.kyc-verifications.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('canRun', false));

        $this->actingAs($pending->user)
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload())
            ->assertForbidden();
        $this->actingAs($pending->user)
            ->post(route('admin.kyc-verifications.record-tin'), ['identifier' => '1234567890', 'outcome' => 'valid'])
            ->assertForbidden();

        $this->assertSame(0, KycVerification::count());

        // Lists the offending requests in the failure message.
        $sent = Http::recorded()->map(fn ($pair) => $pair[0]->method().' '.$pair[0]->url())->values()->all();
        $this->assertSame([], $sent, 'Unexpected outbound HTTP requests');
    }

    public function test_an_advisor_can_only_attach_a_check_to_their_own_client(): void
    {
        $this->fakeProvider();
        $advisor = $this->makeAdvisor();
        $own = $this->makeClient(['advisor_id' => $advisor->id]);
        $other = $this->makeClient();

        $this->actingAs($advisor->user)
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload(['client_reference' => $other->reference]))
            ->assertSessionHasErrors('client_reference');
        $this->assertSame(0, KycVerification::count());

        $this->actingAs($advisor->user)
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload(['client_reference' => $own->reference]))
            ->assertSessionDoesntHaveErrors();
        $this->assertSame($own->id, KycVerification::firstOrFail()->client_id);
    }

    public function test_staff_can_attach_a_check_to_any_client(): void
    {
        $this->fakeProvider();
        $client = $this->makeClient();

        $this->actingAs($this->makeUser('staff'))
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload(['client_reference' => $client->reference]))
            ->assertSessionDoesntHaveErrors();

        $this->assertSame($client->id, KycVerification::firstOrFail()->client_id);
    }

    public function test_a_tin_check_from_the_portal_is_recorded_without_any_api_call(): void
    {
        Http::fake();
        $client = $this->makeClient(['name' => 'Ada Obi Ventures']);
        $staff = $this->makeUser('staff');

        $this->actingAs($staff)->post(route('admin.kyc-verifications.record-tin'), [
            'identifier' => '1234567890',
            'outcome' => 'valid',
            'registered_name' => 'ADA OBI VENTURES LIMITED',
            'client_reference' => $client->reference,
        ])->assertRedirect();

        $record = KycVerification::firstOrFail();
        $this->assertSame('tin', $record->type);
        $this->assertSame('jtb_portal', $record->provider);
        $this->assertSame('manual_valid', $record->status);
        $this->assertSame('******7890', $record->identifier_masked);
        $this->assertSame($client->id, $record->client_id);
        // Expected name defaulted to the linked client's name.
        $this->assertTrue($record->matches['name']);
        $this->assertNull($record->message);
        Http::assertNothingSent();
    }

    public function test_a_tin_recorded_as_invalid_and_an_odd_format_are_noted(): void
    {
        Http::fake();

        $this->actingAs($this->makeUser('staff'))->post(route('admin.kyc-verifications.record-tin'), [
            'identifier' => '98-7654',
            'outcome' => 'invalid',
        ]);

        $record = KycVerification::firstOrFail();
        $this->assertSame('manual_invalid', $record->status);
        $this->assertStringContainsString('usual TIN formats', $record->message);
    }

    public function test_a_tin_with_letters_is_rejected(): void
    {
        $this->actingAs($this->makeUser('staff'))
            ->post(route('admin.kyc-verifications.record-tin'), ['identifier' => 'ABC123', 'outcome' => 'valid'])
            ->assertSessionHasErrors('identifier');

        $this->assertSame(0, KycVerification::count());
    }

    public function test_the_history_can_be_filtered_by_type_status_and_search(): void
    {
        $staff = $this->makeUser('staff');
        $client = $this->makeClient(['name' => 'Chidi Eze']);
        $this->makeCheck($staff->id, ['type' => 'bvn', 'status' => 'verified']);
        $this->makeCheck($staff->id, ['type' => 'nin', 'status' => 'not_found', 'identifier_masked' => '*******9999']);
        $this->makeCheck($staff->id, ['type' => 'tin', 'status' => 'manual_valid', 'provider' => 'jtb_portal', 'client_id' => $client->id]);

        $get = fn (array $query) => $this->actingAs($staff)->get(route('admin.kyc-verifications.index', $query));

        $get(['type' => 'nin'])->assertInertia(fn (Assert $page) => $page->has('verifications.data', 1)->where('verifications.data.0.type', 'nin'));
        $get(['status' => 'verified'])->assertInertia(fn (Assert $page) => $page->has('verifications.data', 1));
        $get(['search' => '9999'])->assertInertia(fn (Assert $page) => $page->has('verifications.data', 1));
        $get(['search' => 'Chidi'])->assertInertia(fn (Assert $page) => $page->has('verifications.data', 1)->where('verifications.data.0.type', 'tin'));
    }

    public function test_the_provider_json_is_saved_encrypted_without_images_or_the_full_number(): void
    {
        $this->fakeProvider(['data' => [
            'firstName' => 'Ada',
            'lastName' => 'Obi',
            'bvn' => self::BVN,
            'photo' => 'base64-image-data',
        ]]);

        $this->actingAs($this->makeUser('staff'))
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload())
            ->assertRedirect();

        $record = KycVerification::firstOrFail();

        $this->assertSame('Ada', $record->raw_response['data']['firstName']);
        $this->assertSame('*******2226', $record->raw_response['data']['bvn']);
        $this->assertArrayNotHasKey('photo', $record->raw_response['data']);

        $stored = json_encode((array) DB::table('kyc_verifications')->first());
        $this->assertStringNotContainsString(self::BVN, $stored);
        $this->assertStringNotContainsString('Ada', $stored);
    }

    public function test_a_not_found_reply_is_saved_as_json_too(): void
    {
        $this->fakeProvider(['message' => 'Record not found', 'status' => 'failed'], 404);

        $this->actingAs($this->makeUser('staff'))
            ->post(route('admin.kyc-verifications.lookup'), $this->lookupPayload());

        $this->assertSame('Record not found', KycVerification::firstOrFail()->raw_response['message']);
    }

    public function test_a_tin_check_keeps_a_json_snapshot_of_what_was_recorded(): void
    {
        Http::fake();

        $this->actingAs($this->makeUser('staff'))->post(route('admin.kyc-verifications.record-tin'), [
            'identifier' => '1234567890',
            'outcome' => 'valid',
            'registered_name' => 'ADA OBI VENTURES LIMITED',
        ])->assertRedirect();

        $raw = KycVerification::firstOrFail()->raw_response;

        $this->assertSame('jtb_portal', $raw['source']);
        $this->assertSame('valid', $raw['outcome']);
        $this->assertSame('ADA OBI VENTURES LIMITED', $raw['registered_name']);
    }
}
