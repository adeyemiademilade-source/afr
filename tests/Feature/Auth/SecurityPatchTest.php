<?php

use App\Models\User;
use Illuminate\Support\Facades\URL;

function verifyLinkFor(User $user, ?string $hash = null): string
{
    return URL::temporarySignedRoute(
        'verification.link',
        now()->addMinutes(60),
        ['id' => $user->id, 'hash' => $hash ?? sha1($user->email)],
    );
}

test('verification link verifies a visitor with no session but does not log them in', function () {
    $user = User::factory()->unverified()->create();

    $response = $this->get(verifyLinkFor($user));

    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
    $this->assertGuest();
    $response->assertRedirect(route('login'));
});

test('verification link sends an already signed-in owner to their dashboard', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->get(verifyLinkFor($user))
        ->assertRedirect();

    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
    $this->assertAuthenticatedAs($user);
});

test('verification link with a wrong hash is rejected', function () {
    $user = User::factory()->unverified()->create();

    $this->get(verifyLinkFor($user, sha1('wrong')))->assertForbidden();

    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});

test('unsigned verification link is rejected', function () {
    $user = User::factory()->unverified()->create();

    $this->get(route('verification.link', ['id' => $user->id, 'hash' => sha1($user->email)]))
        ->assertForbidden();
});

test('guest chat start is rate limited', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->postJson(route('guest-chat.store'), [
            'name' => 'Visitor', 'email' => 'v@example.com', 'body' => 'hello',
        ])->assertSuccessful();
    }

    $this->postJson(route('guest-chat.store'), [
        'name' => 'Visitor', 'email' => 'v@example.com', 'body' => 'hello',
    ])->assertStatus(429);
});

test('redirect_to rejects backslash and control-character open redirects', function () {
    $checker = new class {
        use \App\Http\Responses\Concerns\RedirectsToRoleDashboard;

        public function ok(?string $p): bool
        {
            return $this->isSafeLocalPath($p);
        }
    };

    expect($checker->ok('/portal/orders'))->toBeTrue();
    expect($checker->ok('//evil.com'))->toBeFalse();
    expect($checker->ok('/\\evil.com'))->toBeFalse();
    expect($checker->ok("/\t/evil.com"))->toBeFalse();
    expect($checker->ok('https://evil.com'))->toBeFalse();
    expect($checker->ok(null))->toBeFalse();
});
