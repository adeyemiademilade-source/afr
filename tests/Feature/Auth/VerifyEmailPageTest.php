<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::emailVerification());
});

test('the verify page shows which address the link went to and where to go once verified', function () {
    $user = User::factory()->unverified()->create(['role' => 'client']);

    $this->actingAs($user)
        ->get(route('verification.notice'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('auth/verify-email')
            ->where('email', $user->email)
            ->where('redirectUrl', route('portal.dashboard'))
            ->has('sections.form.continue_label')
            ->has('sections.form.resend_label')
            ->has('sections.form.logout_label'));
});

test('a vendor is sent to the vendor dashboard after verifying', function () {
    $user = User::factory()->unverified()->create(['role' => 'vendor']);

    $this->actingAs($user)
        ->get(route('verification.notice'))
        ->assertInertia(fn (Assert $page) => $page->where('redirectUrl', route('admin.vendor.dashboard')));
});

test('the status endpoint the page polls reports unverified, then verified', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->getJson('/email/verification-status')->assertOk()->assertJson(['verified' => false]);

    $user->markEmailAsVerified();

    $this->actingAs($user->fresh())->getJson('/email/verification-status')->assertOk()->assertJson(['verified' => true]);
});
