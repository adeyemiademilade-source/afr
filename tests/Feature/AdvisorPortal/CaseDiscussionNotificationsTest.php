<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\CaseDiscussionMessage;
use App\Notifications\CaseDiscussionMessagePostedNotification;
use App\Support\CaseDiscussion;
use Illuminate\Support\Facades\Notification;

/**
 * Posting in a case's internal discussion tells the advisors who can read the
 * message — never its author, never the client, and not admin/staff (who read
 * the thread on the admin pages).
 */
class CaseDiscussionNotificationsTest extends AdvisorPortalTestCase
{
    /** A case with an owner, a partial advisor, and a third advisor on another filing. */
    private function scenario(): array
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $third = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $ownersFiling = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $partialFiling = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $thirdFiling = $this->makeOrder(['engagement' => $case, 'advisor_id' => $third->id]);

        return compact('owner', 'partial', 'third', 'case', 'ownersFiling', 'partialFiling', 'thirdFiling');
    }

    public function test_a_case_wide_message_notifies_every_other_advisor_on_the_case_but_not_the_author_or_the_client(): void
    {
        ['owner' => $owner, 'partial' => $partial, 'third' => $third, 'case' => $case] = $this->scenario();
        $stranger = $this->makeAdvisor();
        Notification::fake();

        $this->actingAs($partial->user)
            ->post("/admin/my-cases/{$case->id}/discussion", ['body' => 'Anyone free to help?'])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($owner->user, CaseDiscussionMessagePostedNotification::class);
        Notification::assertSentTo($third->user, CaseDiscussionMessagePostedNotification::class);
        Notification::assertNotSentTo($partial->user, CaseDiscussionMessagePostedNotification::class);
        Notification::assertNotSentTo($stranger->user, CaseDiscussionMessagePostedNotification::class);
        Notification::assertNotSentTo($case->client->user, CaseDiscussionMessagePostedNotification::class);
    }

    public function test_a_message_on_one_filing_only_reaches_the_owner_and_that_filings_advisor(): void
    {
        ['owner' => $owner, 'partial' => $partial, 'third' => $third, 'case' => $case, 'partialFiling' => $partialFiling] = $this->scenario();
        Notification::fake();

        $this->actingAs($owner->user)
            ->post("/admin/my-cases/{$case->id}/discussion", ['body' => 'Your filing needs the CAC receipt', 'service_order_id' => $partialFiling->id])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($partial->user, CaseDiscussionMessagePostedNotification::class);
        Notification::assertNotSentTo($third->user, CaseDiscussionMessagePostedNotification::class);
        Notification::assertNotSentTo($owner->user, CaseDiscussionMessagePostedNotification::class);
    }

    public function test_admin_messages_notify_the_advisors_but_advisor_messages_do_not_page_admin(): void
    {
        ['owner' => $owner, 'case' => $case] = $this->scenario();
        $admin = $this->makeUser('admin');
        Notification::fake();

        $this->actingAs($admin)
            ->post("/admin/engagements/{$case->id}/discussion", ['body' => 'Status please'])
            ->assertSessionHasNoErrors();
        Notification::assertSentTo($owner->user, CaseDiscussionMessagePostedNotification::class);

        $this->actingAs($owner->user)->post("/admin/my-cases/{$case->id}/discussion", ['body' => 'On it']);
        Notification::assertNotSentTo($admin, CaseDiscussionMessagePostedNotification::class);
    }

    public function test_a_standalone_order_message_notifies_its_advisor_only(): void
    {
        $advisor = $this->makeAdvisor();
        $other = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        Notification::fake();

        $this->actingAs($this->makeUser('admin'))
            ->post("/admin/service-orders/{$order->id}/discussion", ['body' => 'Any update?'])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($advisor->user, CaseDiscussionMessagePostedNotification::class);
        Notification::assertNotSentTo($other->user, CaseDiscussionMessagePostedNotification::class);
    }

    public function test_the_owner_writing_alone_on_their_own_case_notifies_nobody(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        Notification::fake();

        $this->actingAs($owner->user)->post("/admin/my-cases/{$case->id}/discussion", ['body' => 'Note to self']);

        Notification::assertNothingSent();
    }

    public function test_every_message_gets_a_bell_entry_but_only_the_first_of_a_burst_is_emailed(): void
    {
        ['owner' => $owner, 'partial' => $partial, 'case' => $case] = $this->scenario();
        Notification::fake();

        $this->actingAs($partial->user);
        foreach (['one', 'two', 'three'] as $text) {
            $this->post("/admin/my-cases/{$case->id}/discussion", ['body' => $text]);
        }

        Notification::assertSentToTimes($owner->user, CaseDiscussionMessagePostedNotification::class, 3);

        $withMail = Notification::sent($owner->user, CaseDiscussionMessagePostedNotification::class)->filter(fn ($n) => $n->sendMail)->count();
        $this->assertSame(1, $withMail);

        // The channels follow the flag: bell + email for the first, bell only after.
        $channels = Notification::sent($owner->user, CaseDiscussionMessagePostedNotification::class)
            ->map(fn ($n) => $n->via($owner->user));
        $this->assertSame([['database', 'mail'], ['database'], ['database']], $channels->all());
    }

    public function test_a_separate_thread_gets_its_own_email(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $caseA = $this->makeEngagement(null, $owner);
        $caseB = $this->makeEngagement(null, $owner);
        $this->makeOrder(['engagement' => $caseA, 'advisor_id' => $partial->id]);
        $this->makeOrder(['engagement' => $caseB, 'advisor_id' => $partial->id]);
        Notification::fake();

        $this->actingAs($partial->user);
        $this->post("/admin/my-cases/{$caseA->id}/discussion", ['body' => 'About A']);
        $this->post("/admin/my-cases/{$caseB->id}/discussion", ['body' => 'About B']);

        $withMail = Notification::sent($owner->user, CaseDiscussionMessagePostedNotification::class)->filter(fn ($n) => $n->sendMail)->count();
        $this->assertSame(2, $withMail);
    }

    public function test_the_only_way_to_post_is_covered_so_a_direct_call_notifies_too(): void
    {
        ['owner' => $owner, 'partial' => $partial, 'case' => $case] = $this->scenario();
        Notification::fake();

        CaseDiscussion::post($partial->user, $case, 'Posted straight through the support class');

        Notification::assertSentTo($owner->user, CaseDiscussionMessagePostedNotification::class);
    }

    public function test_the_notification_names_the_author_and_links_advisors_to_the_case_page(): void
    {
        ['owner' => $owner, 'partial' => $partial, 'case' => $case, 'partialFiling' => $partialFiling] = $this->scenario();
        $standalone = $this->makeOrder(['advisor_id' => $owner->id]);
        $admin = $this->makeUser('admin');

        $caseMessage = CaseDiscussionMessage::create([
            'engagement_id' => $case->id,
            'service_order_id' => $partialFiling->id,
            'user_id' => $partial->user_id,
            'author_name' => $partial->user->name,
            'author_role' => 'agent',
            'body' => 'Need a hand with the CAC form',
        ]);
        $orderMessage = CaseDiscussionMessage::create([
            'engagement_id' => null,
            'service_order_id' => $standalone->id,
            'user_id' => $admin->id,
            'author_name' => $admin->name,
            'author_role' => 'admin',
            'body' => 'Please prioritise',
        ]);

        $payload = (new CaseDiscussionMessagePostedNotification($caseMessage))->toArray($owner->user);

        $this->assertSame('case_message_posted', $payload['type']);
        $this->assertSame($partial->user->name, $payload['author']);
        $this->assertSame($case->reference, $payload['reference']);
        // A message about a filing inside a case opens the case page.
        $this->assertSame(url("/admin/my-cases/{$case->id}"), $payload['url']);

        $orderPayload = (new CaseDiscussionMessagePostedNotification($orderMessage))->toArray($owner->user);
        $this->assertSame($standalone->reference, $orderPayload['reference']);
        $this->assertSame(url("/admin/my-cases/orders/{$standalone->id}"), $orderPayload['url']);

        $this->assertSame($payload['url'], (new CaseDiscussionMessagePostedNotification($caseMessage))->toMail($owner->user)->actionUrl);
    }
}
