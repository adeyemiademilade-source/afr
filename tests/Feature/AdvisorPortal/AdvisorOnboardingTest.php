<?php

namespace Tests\Feature\AdvisorPortal;

use App\Notifications\AdvisorProfileSubmittedNotification;
use App\Notifications\AdvisorVerificationStatusNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

/**
 * Advisor onboarding mirrors the vendor flow: admin invites, the advisor
 * completes their own profile (incl. a CV/certification), admin reviews it.
 * Any change to a verification-sensitive field re-opens review; the right
 * people are told at each step.
 */
class AdvisorOnboardingTest extends AdvisorPortalTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
    }

    private function profilePayload(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Corporate Advisor',
            'department' => 'Compliance',
            'location' => 'Lagos',
            'bio' => 'Ten years in corporate filings.',
        ], $overrides);
    }

    public function test_uploading_a_credential_stores_it_and_resubmits_for_review(): void
    {
        $advisor = $this->makeAdvisor(['verification_status' => 'verified']);

        $this->actingAs($advisor->user)
            ->post(route('admin.advisor.profile.update'), $this->profilePayload([
                'title' => $advisor->title,
                'document' => UploadedFile::fake()->create('cv.pdf', 200, 'application/pdf'),
            ]))
            ->assertSessionHasNoErrors();

        $advisor->refresh();

        $this->assertSame('pending', $advisor->verification_status);
        $this->assertSame('cv.pdf', $advisor->document_original_name);
        $this->assertNotNull($advisor->profile_submitted_at);
        Storage::disk('local')->assertExists($advisor->document_path);
    }

    public function test_replacing_the_credential_deletes_the_old_file(): void
    {
        $advisor = $this->makeAdvisor();

        $this->actingAs($advisor->user)->post(route('admin.advisor.profile.update'), $this->profilePayload([
            'document' => UploadedFile::fake()->create('old.pdf', 50, 'application/pdf'),
        ]));
        $old = $advisor->refresh()->document_path;

        $this->actingAs($advisor->user)->post(route('admin.advisor.profile.update'), $this->profilePayload([
            'document' => UploadedFile::fake()->create('new.pdf', 50, 'application/pdf'),
        ]));

        Storage::disk('local')->assertMissing($old);
        Storage::disk('local')->assertExists($advisor->refresh()->document_path);
    }

    public function test_disallowed_credential_file_types_are_rejected(): void
    {
        $advisor = $this->makeAdvisor();

        $this->actingAs($advisor->user)
            ->post(route('admin.advisor.profile.update'), $this->profilePayload([
                'document' => UploadedFile::fake()->create('payload.exe', 10),
            ]))
            ->assertSessionHasErrors('document');
    }

    public function test_saving_without_changing_anything_sensitive_keeps_verification(): void
    {
        $advisor = $this->makeAdvisor([
            'department' => 'Compliance',
            'location' => 'Lagos',
            'bio' => 'Ten years in corporate filings.',
            'verification_status' => 'verified',
        ]);

        $this->actingAs($advisor->user)
            ->post(route('admin.advisor.profile.update'), $this->profilePayload(['title' => $advisor->title]));

        $this->assertSame('verified', $advisor->refresh()->verification_status);
    }

    public function test_submitting_notifies_reviewers_and_the_advisor(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor(['verification_status' => 'verified']);
        Notification::fake();

        $this->actingAs($advisor->user)
            ->post(route('admin.advisor.profile.update'), $this->profilePayload(['title' => $advisor->title, 'bio' => 'Changed bio']));

        Notification::assertSentTo($admin, AdvisorProfileSubmittedNotification::class);
        Notification::assertSentTo($advisor->user, AdvisorVerificationStatusNotification::class);
    }

    public function test_admin_verifying_notifies_only_the_advisor(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor(['verification_status' => 'pending']);
        Notification::fake();

        $this->actingAs($admin)->patch(route('admin.advisors.verify', $advisor))->assertRedirect();

        $this->assertSame('verified', $advisor->refresh()->verification_status);
        Notification::assertSentTo($advisor->user, AdvisorVerificationStatusNotification::class);
        Notification::assertNotSentTo($admin, AdvisorProfileSubmittedNotification::class);
    }

    public function test_rejecting_requires_notes_and_surfaces_them_to_the_advisor(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor(['verification_status' => 'pending']);

        $this->actingAs($admin)
            ->patch(route('admin.advisors.reject', $advisor), [])
            ->assertSessionHasErrors('verification_notes');

        $this->actingAs($admin)
            ->patch(route('admin.advisors.reject', $advisor), ['verification_notes' => 'Please attach your licence.']);

        $this->assertSame('rejected', $advisor->refresh()->verification_status);

        $this->actingAs($advisor->user)
            ->get(route('admin.advisor.profile.edit'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('advisor.verification_status', 'rejected')
                ->where('advisor.verification_notes', 'Please attach your licence.'));
    }

    public function test_inviting_an_advisor_does_not_alert_reviewers(): void
    {
        $admin = $this->makeUser('admin');
        Notification::fake();

        $this->actingAs($admin)->post(route('admin.advisors.store'), [
            'name' => 'New Advisor',
            'email' => 'new.advisor@example.test',
            'title' => 'Corporate Advisor',
            'max_cases' => 10,
        ]);

        Notification::assertNotSentTo($admin, AdvisorProfileSubmittedNotification::class);
    }

    public function test_admin_can_download_the_credential_and_others_cannot(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor();
        $other = $this->makeAdvisor();

        $this->actingAs($advisor->user)->post(route('admin.advisor.profile.update'), $this->profilePayload([
            'document' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ]));

        $this->actingAs($admin)->get(route('admin.advisors.document', $advisor))->assertOk();
        $this->actingAs($other->user)->get(route('admin.advisors.document', $advisor))->assertForbidden();
    }

    public function test_document_route_404s_when_nothing_was_uploaded(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor();

        $this->actingAs($admin)->get(route('admin.advisors.document', $advisor))->assertNotFound();
    }

    public function test_removing_an_advisor_deletes_their_credential_file(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor();

        $this->actingAs($advisor->user)->post(route('admin.advisor.profile.update'), $this->profilePayload([
            'document' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ]));
        $path = $advisor->refresh()->document_path;

        $this->actingAs($admin)->delete(route('admin.advisors.destroy', $advisor));

        Storage::disk('local')->assertMissing($path);
    }

    // ---- linking an existing agent account (the vendor-style path) ----

    public function test_admin_can_link_an_existing_agent_account_without_a_new_login(): void
    {
        $admin = $this->makeUser('admin');
        $agent = $this->makeUser('agent');
        Notification::fake();

        $this->actingAs($admin)->post(route('admin.advisors.store'), [
            'user_id' => $agent->id,
            'title' => 'Corporate Advisor',
            'max_cases' => 10,
        ])->assertSessionHasNoErrors();

        $advisor = \App\Models\Advisor::where('user_id', $agent->id)->firstOrFail();
        $this->assertSame('pending', $advisor->verification_status);
        $this->assertNull($advisor->profile_submitted_at);
        $this->assertSame(1, \App\Models\User::where('email', $agent->email)->count());
        Notification::assertNotSentTo($admin, AdvisorProfileSubmittedNotification::class);
    }

    public function test_linking_works_even_when_the_form_also_sends_the_accounts_own_email(): void
    {
        $admin = $this->makeUser('admin');
        $agent = $this->makeUser('agent');

        $this->actingAs($admin)->post(route('admin.advisors.store'), [
            'user_id' => $agent->id,
            'name' => $agent->name,
            'email' => $agent->email, // "already taken" by the account being linked — must be fine
            'title' => 'Corporate Advisor',
            'max_cases' => 10,
        ])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('advisors', ['user_id' => $agent->id]);
    }

    public function test_only_unlinked_agent_accounts_are_offered_in_the_picker(): void
    {
        $admin = $this->makeUser('admin');
        $free = $this->makeUser('agent');
        $this->makeUser('vendor');
        $linked = $this->makeAdvisor();
        $removed = $this->makeAdvisor();
        $removed->delete(); // soft-deleted rows still hold advisors.user_id

        $this->actingAs($admin)
            ->get(route('admin.advisors.index'))
            ->assertInertia(function ($page) use ($free, $linked, $removed) {
                // Every agent account is listed; only the free one is selectable.
                $page->has('linkableUsers', 3);
                $byId = collect($page->toArray()['props']['linkableUsers'])->keyBy('id');
                $this->assertFalse($byId[$free->id]['has_advisor']);
                $this->assertTrue($byId[$linked->user_id]['has_advisor']);
                $this->assertTrue($byId[$removed->user_id]['has_advisor']);
            });
    }

    public function test_the_advisors_page_receives_the_awaiting_setup_accounts(): void
    {
        $admin = $this->makeUser('admin');
        $waiting = $this->makeUser('agent');

        $this->actingAs($admin)
            ->get(route('admin.advisors.index'))
            ->assertInertia(fn ($page) => $page
                ->component('admin/advisors/Index')
                ->where('linkableUsers.0.email', $waiting->email));
    }

    public function test_a_non_agent_or_already_linked_account_cannot_be_linked(): void
    {
        $admin = $this->makeUser('admin');
        $client = $this->makeUser('client');
        $taken = $this->makeAdvisor();

        foreach ([$client->id, $taken->user_id] as $userId) {
            $this->actingAs($admin)
                ->post(route('admin.advisors.store'), ['user_id' => $userId, 'title' => 'Advisor', 'max_cases' => 5])
                ->assertSessionHasErrors('user_id');
        }
    }

    public function test_name_and_email_are_still_required_when_inviting_a_new_login(): void
    {
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)
            ->post(route('admin.advisors.store'), ['title' => 'Advisor', 'max_cases' => 5])
            ->assertSessionHasErrors(['name', 'email']);
    }

    // ---- first sign-in ----

    public function test_a_newly_added_advisor_lands_on_the_profile_form_once_per_session(): void
    {
        $advisor = $this->makeAdvisor(['verification_status' => 'pending']);

        $this->actingAs($advisor->user)
            ->get(route('admin.advisor.dashboard'))
            ->assertRedirect(route('admin.advisor.profile.edit'));

        // Not a lock: going back to the dashboard works.
        $this->get(route('admin.advisor.dashboard'))->assertOk();
    }

    public function test_verified_or_already_submitted_advisors_are_not_redirected(): void
    {
        $verified = $this->makeAdvisor();
        $submitted = $this->makeAdvisor(['verification_status' => 'pending', 'profile_submitted_at' => now()]);

        $this->actingAs($verified->user)->get(route('admin.advisor.dashboard'))->assertOk();
        $this->actingAs($submitted->user)->get(route('admin.advisor.dashboard'))->assertOk();
    }

    public function test_first_submission_from_pending_still_alerts_reviewers(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor(['verification_status' => 'pending']);
        Notification::fake();

        $this->actingAs($advisor->user)
            ->post(route('admin.advisor.profile.update'), $this->profilePayload(['title' => $advisor->title]));

        $this->assertNotNull($advisor->refresh()->profile_submitted_at);
        Notification::assertSentTo($admin, AdvisorProfileSubmittedNotification::class);
    }

    // ---- agent account with no advisor record yet ----

    public function test_an_unlinked_agent_sees_a_setup_state_not_an_error(): void
    {
        $agent = $this->makeUser('agent');

        $this->actingAs($agent)
            ->get(route('admin.advisor.dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('advisor', null));

        $this->actingAs($agent)
            ->get(route('admin.advisor.profile.edit'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('advisor', null));
    }

    public function test_an_unlinked_agent_cannot_save_a_profile(): void
    {
        $agent = $this->makeUser('agent');

        $this->actingAs($agent)
            ->post(route('admin.advisor.profile.update'), $this->profilePayload())
            ->assertForbidden();
    }

    public function test_admin_dashboard_counts_agent_accounts_awaiting_setup(): void
    {
        $admin = $this->makeUser('admin');
        $this->makeUser('agent');            // waiting
        $this->makeAdvisor();                // already linked
        $removed = $this->makeAdvisor();
        $removed->delete();                  // soft-deleted still counts as linked

        $this->actingAs($admin)
            ->get(route('admin.dashboard'))
            ->assertInertia(fn ($page) => $page->where('attention.agents_awaiting_setup', 1));
    }

    public function test_an_unverified_advisor_cannot_be_assigned_work(): void
    {
        $advisor = $this->makeAdvisor(['verification_status' => 'pending']);

        $this->assertNotNull($advisor->assignmentBlocker());

        $advisor->update(['verification_status' => 'verified']);

        $this->assertNull($advisor->assignmentBlocker());
    }
}
