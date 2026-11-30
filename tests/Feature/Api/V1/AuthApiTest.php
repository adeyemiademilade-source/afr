<?php

namespace Tests\Feature\Api\V1;

use App\Models\Client;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Tests\Feature\VendorPortal\VendorPortalTestCase;

/**
 * Mobile API v1 — sign-in, accounts and devices (Stage 0 of the mobile
 * app proposal). The factory password is "password".
 */
class AuthApiTest extends VendorPortalTestCase
{
    private const PASSWORD = 'password';

    /** A request the way the app makes it: JSON, optional bearer token. */
    private function api(string $method, string $uri, array $data = [], ?string $token = null)
    {
        // Each call is a fresh "request": drop the guard's cached user so a
        // revoked or switched token is really re-checked.
        $this->app['auth']->forgetGuards();

        $headers = $token ? ['Authorization' => "Bearer {$token}"] : [];

        return $this->json($method, "/api/v1/{$uri}", $data, $headers);
    }

    private function loginToken(User $user, string $device = 'Test phone'): string
    {
        return $this->api('POST', 'auth/login', [
            'email' => $user->email, 'password' => self::PASSWORD, 'device_name' => $device,
        ])->assertOk()->json('data.token');
    }

    private function enableTwoFactor(User $user): void
    {
        $user->forceFill([
            'two_factor_secret' => encrypt('SECRETKEY'),
            'two_factor_recovery_codes' => encrypt(json_encode(['aaaaa-bbbbb', 'ccccc-ddddd'])),
            'two_factor_confirmed_at' => now(),
        ])->save();

        $this->mock(TwoFactorAuthenticationProvider::class, fn ($m) => $m
            ->shouldReceive('verify')->andReturnUsing(fn ($secret, $code) => $code === '123456'));
    }

    /* ------------------------------ login ------------------------------ */

    public function test_a_client_logs_in_and_the_token_opens_their_profile(): void
    {
        $client = $this->makeClient();
        $user = $client->user;

        $response = $this->api('POST', 'auth/login', [
            'email' => $user->email, 'password' => self::PASSWORD, 'device_name' => 'Ada iPhone',
        ])->assertOk()
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.user.email', $user->email)
            ->assertJsonPath('data.user.role', 'client')
            ->assertJsonPath('data.user.client_id', $client->id)
            ->assertJsonMissingPath('data.user.password');

        $token = $response->json('data.token');

        $this->api('GET', 'me', [], $token)->assertOk()->assertJsonPath('data.id', $user->id);
        $this->assertSame('Ada iPhone', $user->tokens()->first()->name);
    }

    public function test_a_vendor_can_log_in_too(): void
    {
        $vendor = $this->makeVendor();

        $this->api('POST', 'auth/login', [
            'email' => $vendor->user->email, 'password' => self::PASSWORD, 'device_name' => 'Pixel',
        ])->assertOk()
            ->assertJsonPath('data.user.role', 'vendor')
            ->assertJsonPath('data.user.vendor.id', $vendor->id);
    }

    public function test_wrong_credentials_are_refused_without_saying_which_part_was_wrong(): void
    {
        $user = $this->makeUser('client');

        $this->api('POST', 'auth/login', ['email' => $user->email, 'password' => 'nope', 'device_name' => 'x'])
            ->assertStatus(422)->assertJsonValidationErrors('email');

        $this->api('POST', 'auth/login', ['email' => 'nobody@example.test', 'password' => self::PASSWORD, 'device_name' => 'x'])
            ->assertStatus(422)->assertJsonValidationErrors('email');

        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_staff_and_admin_accounts_are_not_served_by_the_mobile_app(): void
    {
        foreach (['admin', 'staff', 'agent'] as $role) {
            $user = $this->makeUser($role);

            $this->api('POST', 'auth/login', ['email' => $user->email, 'password' => self::PASSWORD, 'device_name' => 'x'])
                ->assertForbidden()->assertJsonPath('code', 'role_not_supported');

            $this->assertSame(0, $user->tokens()->count());
        }
    }

    public function test_a_disabled_account_cannot_log_in(): void
    {
        $user = $this->makeUser('client');
        $user->forceFill(['disabled_at' => now()])->save();

        $this->api('POST', 'auth/login', ['email' => $user->email, 'password' => self::PASSWORD, 'device_name' => 'x'])
            ->assertForbidden()->assertJsonPath('code', 'account_disabled');
    }

    public function test_an_account_disabled_after_login_is_locked_out_on_the_next_request(): void
    {
        $user = $this->makeUser('client');
        $token = $this->loginToken($user);

        $user->forceFill(['disabled_at' => now()])->save();

        $this->api('GET', 'me', [], $token)->assertForbidden()->assertJsonPath('code', 'account_disabled');
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_errors_are_json_even_without_an_accept_header(): void
    {
        $this->app['auth']->forgetGuards();

        $this->post('/api/v1/auth/login', [])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/json');

        $this->app['auth']->forgetGuards();

        $this->get('/api/v1/me')->assertStatus(401)->assertJsonPath('message', 'Unauthenticated.');
    }

    /* ------------------------------ register ------------------------------ */

    public function test_a_new_client_registers_and_is_sent_a_verification_email(): void
    {
        $response = $this->api('POST', 'auth/register', [
            'name' => 'Ada Obi', 'email' => 'ada@example.test', 'phone' => '+2348012345678',
            'password' => 'Str0ng!Passw0rd#1', 'password_confirmation' => 'Str0ng!Passw0rd#1',
            'terms' => true, 'device_name' => 'Ada iPhone',
        ])->assertCreated()
            ->assertJsonPath('data.user.role', 'client')
            ->assertJsonPath('data.user.email_verified', false);

        $user = User::where('email', 'ada@example.test')->firstOrFail();

        $this->assertNotNull(Client::where('user_id', $user->id)->first());
        $this->assertNotEmpty($response->json('data.token'));
        // Sent through the same event as web sign-up.
        \Illuminate\Support\Facades\Notification::assertSentTo($user, \App\Notifications\QueuedVerifyEmail::class);
    }

    public function test_registering_needs_terms_and_a_new_email(): void
    {
        $existing = $this->makeUser('client');
        $payload = [
            'name' => 'Ada Obi', 'email' => 'ada@example.test',
            'password' => 'Str0ng!Passw0rd#1', 'password_confirmation' => 'Str0ng!Passw0rd#1', 'device_name' => 'x',
        ];

        $this->api('POST', 'auth/register', $payload)->assertStatus(422)->assertJsonValidationErrors('terms');
        $this->api('POST', 'auth/register', $payload + ['terms' => true, 'email' => $existing->email])
            ->assertStatus(422)->assertJsonValidationErrors('email');

        $this->assertNull(User::where('email', 'ada@example.test')->first());
    }

    /* ------------------------------ devices ------------------------------ */

    public function test_logout_revokes_only_that_devices_token(): void
    {
        $user = $this->makeUser('client');
        $phone = $this->loginToken($user, 'Phone');
        $tablet = $this->loginToken($user, 'Tablet');

        $this->api('POST', 'auth/logout', [], $phone)->assertNoContent();

        $this->api('GET', 'me', [], $phone)->assertUnauthorized();
        $this->api('GET', 'me', [], $tablet)->assertOk();
    }

    public function test_logout_all_revokes_every_device(): void
    {
        $user = $this->makeUser('client');
        $phone = $this->loginToken($user, 'Phone');
        $tablet = $this->loginToken($user, 'Tablet');

        $this->api('POST', 'auth/logout-all', [], $phone)->assertNoContent();

        $this->api('GET', 'me', [], $phone)->assertUnauthorized();
        $this->api('GET', 'me', [], $tablet)->assertUnauthorized();
    }

    public function test_a_person_can_list_and_revoke_their_devices_but_not_someone_elses(): void
    {
        $user = $this->makeUser('client');
        $other = $this->makeUser('client');
        $phone = $this->loginToken($user, 'Phone');
        $this->loginToken($user, 'Tablet');
        $this->loginToken($other, 'Other person');

        $list = $this->api('GET', 'auth/sessions', [], $phone)->assertOk();
        $this->assertCount(2, $list->json('data'));
        $this->assertSame(['Phone'], collect($list->json('data'))->where('current', true)->pluck('device_name')->all());

        $tabletId = collect($list->json('data'))->firstWhere('device_name', 'Tablet')['id'];
        $otherId = $other->tokens()->first()->id;

        $this->api('DELETE', "auth/sessions/{$otherId}", [], $phone)->assertNotFound();
        $this->api('DELETE', "auth/sessions/{$tabletId}", [], $phone)->assertNoContent();
        $this->assertSame(1, $user->tokens()->count());
    }

    /* ------------------------------ two-factor ------------------------------ */

    public function test_two_factor_login_gives_a_challenge_then_a_token(): void
    {
        $user = $this->makeUser('client');
        $this->enableTwoFactor($user);

        $login = $this->api('POST', 'auth/login', ['email' => $user->email, 'password' => self::PASSWORD, 'device_name' => 'Phone'])
            ->assertOk()->assertJsonPath('data.two_factor_required', true)->assertJsonMissingPath('data.token');

        $this->assertSame(0, $user->tokens()->count());

        $challenge = $login->json('data.two_factor_token');

        $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge, 'code' => '000000'])
            ->assertStatus(422)->assertJsonValidationErrors('code');

        $token = $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge, 'code' => '123456'])
            ->assertOk()->json('data.token');

        $this->api('GET', 'me', [], $token)->assertOk();
        $this->assertSame('Phone', $user->tokens()->first()->name);

        // A challenge works once.
        $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge, 'code' => '123456'])
            ->assertStatus(422)->assertJsonPath('code', 'two_factor_token_invalid');
    }

    public function test_a_recovery_code_works_once(): void
    {
        $user = $this->makeUser('client');
        $this->enableTwoFactor($user);

        $challenge = fn () => $this->api('POST', 'auth/login', ['email' => $user->email, 'password' => self::PASSWORD, 'device_name' => 'x'])
            ->json('data.two_factor_token');

        $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge(), 'recovery_code' => 'aaaaa-bbbbb'])->assertOk();
        $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge(), 'recovery_code' => 'aaaaa-bbbbb'])
            ->assertStatus(422)->assertJsonValidationErrors('recovery_code');
    }

    public function test_too_many_wrong_two_factor_codes_lock_the_challenge(): void
    {
        $user = $this->makeUser('client');
        $this->enableTwoFactor($user);

        $challenge = $this->api('POST', 'auth/login', ['email' => $user->email, 'password' => self::PASSWORD, 'device_name' => 'x'])
            ->json('data.two_factor_token');

        for ($i = 0; $i < 4; $i++) {
            $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge, 'code' => '000000'])->assertStatus(422);
        }

        $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge, 'code' => '000000'])
            ->assertStatus(429)->assertJsonPath('code', 'two_factor_locked');

        // Even the right code no longer works on that challenge.
        $this->api('POST', 'auth/two-factor-challenge', ['two_factor_token' => $challenge, 'code' => '123456'])->assertStatus(422);
    }

    /* ------------------------------ email verification ------------------------------ */

    public function test_the_app_can_check_and_resend_email_verification(): void
    {
        $user = $this->makeUser('client');
        $user->forceFill(['email_verified_at' => null])->save();
        $token = $this->loginToken($user);

        $this->api('GET', 'auth/email/status', [], $token)->assertOk()->assertJsonPath('data.verified', false);
        $this->api('POST', 'auth/email/resend', [], $token)->assertStatus(202);
        \Illuminate\Support\Facades\Notification::assertSentTo($user, \App\Notifications\QueuedVerifyEmail::class);

        $user->markEmailAsVerified();

        $this->api('GET', 'auth/email/status', [], $token)->assertJsonPath('data.verified', true);
        $this->api('POST', 'auth/email/resend', [], $token)->assertOk();
    }

    public function test_the_verified_guard_answers_with_a_json_code(): void
    {
        Route::middleware(['api', 'auth:sanctum', 'api.active', 'api.verified'])
            ->get('/api/v1/_test/verified-only', fn () => ['ok' => true]);

        $user = $this->makeUser('client');
        $user->forceFill(['email_verified_at' => null])->save();
        $token = $this->loginToken($user);

        $this->api('GET', '_test/verified-only', [], $token)->assertForbidden()->assertJsonPath('code', 'email_unverified');

        $user->markEmailAsVerified();

        $this->api('GET', '_test/verified-only', [], $token)->assertOk();
    }

    /* ------------------------------ passwords ------------------------------ */

    public function test_forgot_password_answers_the_same_for_unknown_emails(): void
    {
        $user = $this->makeUser('client');

        $known = $this->api('POST', 'auth/forgot-password', ['email' => $user->email])->assertOk();
        $unknown = $this->api('POST', 'auth/forgot-password', ['email' => 'nobody@example.test'])->assertOk();

        $this->assertSame($known->json('message'), $unknown->json('message'));
        \Illuminate\Support\Facades\Notification::assertSentTo($user, ResetPassword::class);
    }

    public function test_resetting_the_password_signs_out_every_device(): void
    {
        $user = $this->makeUser('client');
        $token = $this->loginToken($user);

        $reset = Password::broker()->createToken($user);

        $this->api('POST', 'auth/reset-password', [
            'token' => $reset, 'email' => $user->email,
            'password' => 'N3w!Strong#Passw0rd', 'password_confirmation' => 'N3w!Strong#Passw0rd',
        ])->assertOk();

        $this->assertTrue(Hash::check('N3w!Strong#Passw0rd', $user->fresh()->password));
        $this->api('GET', 'me', [], $token)->assertUnauthorized();
    }

    public function test_a_bad_reset_token_is_refused(): void
    {
        $user = $this->makeUser('client');

        $this->api('POST', 'auth/reset-password', [
            'token' => 'not-a-real-token', 'email' => $user->email,
            'password' => 'N3w!Strong#Passw0rd', 'password_confirmation' => 'N3w!Strong#Passw0rd',
        ])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_changing_the_password_needs_the_current_one_and_signs_out_other_devices(): void
    {
        $user = $this->makeUser('client');
        $phone = $this->loginToken($user, 'Phone');
        $tablet = $this->loginToken($user, 'Tablet');
        $new = ['password' => 'N3w!Strong#Passw0rd', 'password_confirmation' => 'N3w!Strong#Passw0rd'];

        $this->api('PUT', 'me/password', $new + ['current_password' => 'wrong'], $phone)
            ->assertStatus(422)->assertJsonValidationErrors('current_password');

        $this->api('PUT', 'me/password', $new + ['current_password' => self::PASSWORD], $phone)->assertOk();

        $this->assertTrue(Hash::check('N3w!Strong#Passw0rd', $user->fresh()->password));
        $this->api('GET', 'me', [], $phone)->assertOk();
        $this->api('GET', 'me', [], $tablet)->assertUnauthorized();
    }

    /* ------------------------------ profile ------------------------------ */

    public function test_a_person_can_update_their_name_and_phone_but_not_their_role_or_email(): void
    {
        $user = $this->makeUser('client');
        $token = $this->loginToken($user);

        $this->api('PATCH', 'me', ['name' => 'New Name', 'phone' => '+2348000000000', 'role' => 'admin', 'email' => 'x@example.test'], $token)
            ->assertOk()->assertJsonPath('data.name', 'New Name');

        $fresh = $user->fresh();
        $this->assertSame('New Name', $fresh->name);
        $this->assertSame('client', $fresh->role);
        $this->assertSame($user->email, $fresh->email);
    }
}
