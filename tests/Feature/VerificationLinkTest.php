<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\URL;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

class VerificationLinkTest extends AdvisorPortalTestCase
{
    private function linkFor($user, $expiresIn = 60): string
    {
        return URL::temporarySignedRoute('verification.link', now()->addMinutes($expiresIn), [
            'id' => $user->getKey(),
            'hash' => sha1($user->getEmailForVerification()),
        ]);
    }

    public function test_the_emailed_link_lasts_a_day_by_default(): void
    {
        $this->assertSame(1440, config('auth.verification.expire'));
    }

    public function test_a_valid_link_verifies_the_account(): void
    {
        $user = $this->makeUser('vendor');
        $user->forceFill(['email_verified_at' => null])->save();

        $this->get($this->linkFor($user))->assertRedirect(route('login'));

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_an_expired_link_redirects_to_login_with_an_explanation_instead_of_a_403(): void
    {
        $user = $this->makeUser('vendor');
        $user->forceFill(['email_verified_at' => null])->save();
        $link = $this->linkFor($user, 60);

        $this->travel(2)->hours();

        $this->get($link)
            ->assertRedirect(route('login'))
            ->assertSessionHas('status');

        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_a_tampered_link_does_not_verify(): void
    {
        $user = $this->makeUser('vendor');
        $user->forceFill(['email_verified_at' => null])->save();

        $this->get($this->linkFor($user).'x')->assertRedirect(route('login'));

        $this->assertNull($user->fresh()->email_verified_at);
    }
}
