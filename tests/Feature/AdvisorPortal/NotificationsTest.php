<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\Message;
use App\Notifications\AdvisorAssignedNotification;
use App\Notifications\ClientDocumentReceivedNotification;
use App\Notifications\ClientMessageReceivedNotification;
use App\Notifications\ServiceOrderStatusChangedNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Notification;

/**
 * Who gets told what: advisors hear about assignments, client documents and
 * client messages; clients hear when a filing moves. Records are built first
 * and Notification::fake() is called again afterwards, so each test asserts
 * only on what the action under test sent.
 */
class NotificationsTest extends AdvisorPortalTestCase
{
    /** Forget everything sent while the test's records were being built. */
    private function resetNotifications(): void
    {
        Notification::fake();
    }

    private function clientSays(\App\Models\Client $client, string $body = 'Hello'): Message
    {
        return Model::unguarded(fn () => Message::create([
            'client_id' => $client->id,
            'sender_id' => $client->user_id,
            'body' => $body,
        ]));
    }

    // ---- assignments --------------------------------------------------

    public function test_assigning_a_case_tells_the_advisor_once_not_once_per_filing(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement();
        $this->makeOrder(['engagement' => $case]);
        $this->makeOrder(['engagement' => $case]);
        $this->makeOrder(['engagement' => $case]);
        $this->resetNotifications();

        $this->actingAs($this->makeUser('admin'))
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $advisor->id])
            ->assertSessionHasNoErrors();

        Notification::assertSentToTimes($advisor->user, AdvisorAssignedNotification::class, 1);
    }

    public function test_a_standalone_order_and_a_partial_filing_notify_but_a_filing_for_the_case_owner_does_not(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $standalone = $this->makeOrder();
        $mine = $this->makeOrder(['engagement' => $case]);
        $partialFiling = $this->makeOrder(['engagement' => $case]);
        $this->resetNotifications();

        $this->actingAs($this->makeUser('admin'));
        $this->patch("/admin/service-orders/{$standalone->id}", ['advisor_id' => $owner->id]);
        $this->patch("/admin/service-orders/{$partialFiling->id}", ['advisor_id' => $partial->id]);
        $this->patch("/admin/service-orders/{$mine->id}", ['advisor_id' => $owner->id]);

        // The owner heard about the standalone order only — the filing inside
        // their own case is covered by the case itself.
        Notification::assertSentToTimes($owner->user, AdvisorAssignedNotification::class, 1);
        Notification::assertSentToTimes($partial->user, AdvisorAssignedNotification::class, 1);
    }

    public function test_creating_a_case_or_an_order_with_an_advisor_notifies_them(): void
    {
        $advisor = $this->makeAdvisor();
        $client = $this->makeClient();
        $package = $this->makePackage();
        $package->services()->attach($this->makeService()->id, ['quantity' => 1, 'sort_order' => 0]);
        $service = $this->makeService();
        $this->resetNotifications();

        $this->actingAs($this->makeUser('admin'));
        $this->post('/admin/engagements', ['client_id' => $client->id, 'package_id' => $package->id, 'advisor_id' => $advisor->id]);
        $this->post('/admin/service-orders', ['client_id' => $client->id, 'service_id' => $service->id, 'advisor_id' => $advisor->id]);

        // One for the case (its filing is covered by it) + one for the standalone order.
        Notification::assertSentToTimes($advisor->user, AdvisorAssignedNotification::class, 2);
    }

    public function test_nobody_is_notified_about_an_assignment_they_made_themselves(): void
    {
        $adminAdvisor = $this->makeAdvisor([], ['role' => 'admin']);
        $case = $this->makeEngagement();
        $this->resetNotifications();

        $this->actingAs($adminAdvisor->user)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $adminAdvisor->id])
            ->assertSessionHasNoErrors();

        Notification::assertNothingSentTo($adminAdvisor->user);
    }

    public function test_the_assignment_link_goes_to_my_cases_for_advisors(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->assertSame(url("/admin/my-cases/{$case->id}"), (new AdvisorAssignedNotification($case))->toArray($advisor->user)['url']);
        $this->assertSame(url("/admin/my-cases/orders/{$order->id}"), (new AdvisorAssignedNotification($order))->toArray($advisor->user)['url']);
    }

    // ---- documents ----------------------------------------------------

    public function test_a_client_upload_notifies_the_filing_advisor_and_the_case_owner(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $this->resetNotifications();

        $this->makeDocument($filing);

        Notification::assertSentToTimes($partial->user, ClientDocumentReceivedNotification::class, 1);
        Notification::assertSentToTimes($owner->user, ClientDocumentReceivedNotification::class, 1);
    }

    public function test_a_burst_of_uploads_on_one_filing_is_one_notification(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        foreach (range(1, 5) as $i) {
            $this->makeDocument($filing);
        }

        Notification::assertSentToTimes($advisor->user, ClientDocumentReceivedNotification::class, 1);
    }

    public function test_uploads_on_different_filings_are_not_merged(): void
    {
        $advisor = $this->makeAdvisor();
        $a = $this->makeOrder(['advisor_id' => $advisor->id]);
        $b = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        $this->makeDocument($a);
        $this->makeDocument($b);

        Notification::assertSentToTimes($advisor->user, ClientDocumentReceivedNotification::class, 2);
    }

    public function test_staff_uploaded_documents_and_work_nobody_holds_stay_quiet(): void
    {
        $advisor = $this->makeAdvisor();
        $held = $this->makeOrder(['advisor_id' => $advisor->id]);
        $unheld = $this->makeOrder();
        $staff = $this->makeUser('staff');
        $this->resetNotifications();

        $this->makeDocument($held, ['uploaded_by_user_id' => $staff->id]);
        $this->makeDocument($unheld);

        Notification::assertNothingSent();
    }

    public function test_a_replaced_file_notifies_again(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $document = $this->makeDocument($filing, ['status' => 'rejected', 'rejection_reason' => 'blurry']);
        $this->resetNotifications();

        // What Client\DocumentController::replace() does: new file, back to pending.
        $document->update(['file_path' => 'documents/test/replacement.pdf', 'status' => 'pending']);

        Notification::assertSentTo(
            $advisor->user,
            ClientDocumentReceivedNotification::class,
            fn ($notification) => $notification->event === 'replaced'
        );
    }

    public function test_reviewing_a_document_does_not_notify_the_advisor_but_does_notify_the_client(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $document = $this->makeDocument($filing);
        $this->resetNotifications();

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/documents/{$document->id}/approve")
            ->assertRedirect();

        Notification::assertNotSentTo($advisor->user, ClientDocumentReceivedNotification::class);
        Notification::assertSentTo($filing->client->user, \App\Notifications\DocumentStatusNotification::class);
    }

    // ---- chat ---------------------------------------------------------

    public function test_a_client_message_notifies_their_advisor_and_emails_only_when_offline(): void
    {
        $offline = $this->makeAdvisor();
        $online = $this->makeAdvisor(['last_seen_at' => now()]);
        $clientA = $this->makeClient(['advisor_id' => $offline->id]);
        $clientB = $this->makeClient(['advisor_id' => $online->id]);
        $this->resetNotifications();

        $this->clientSays($clientA);
        $this->clientSays($clientB);

        Notification::assertSentTo($offline->user, ClientMessageReceivedNotification::class,
            fn ($n, $channels) => in_array('mail', $channels, true));
        Notification::assertSentTo($online->user, ClientMessageReceivedNotification::class,
            fn ($n, $channels) => $channels === ['database']);
    }

    public function test_a_run_of_unread_messages_is_one_notification_until_the_advisor_reads_them(): void
    {
        $advisor = $this->makeAdvisor();
        $client = $this->makeClient(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        $first = $this->clientSays($client, 'one');
        $this->clientSays($client, 'two');
        $this->clientSays($client, 'three');
        Notification::assertSentToTimes($advisor->user, ClientMessageReceivedNotification::class, 1);

        // Reading the chat marks messages read (AdvisorChatController::show) —
        // the next message starts a fresh run.
        Message::where('client_id', $client->id)->update(['read_at' => now()]);
        $this->clientSays($client, 'four');
        Notification::assertSentToTimes($advisor->user, ClientMessageReceivedNotification::class, 2);
    }

    public function test_replies_and_messages_with_nobody_to_notify_send_nothing(): void
    {
        $advisor = $this->makeAdvisor();
        $withAdvisor = $this->makeClient(['advisor_id' => $advisor->id]);
        $noAdvisor = $this->makeClient();
        $this->resetNotifications();

        // The advisor replying to the client.
        Model::unguarded(fn () => Message::create([
            'client_id' => $withAdvisor->id,
            'sender_id' => $advisor->user_id,
            'body' => 'Hi, how can I help?',
        ]));
        // A client nobody is working with.
        $this->clientSays($noAdvisor);

        Notification::assertNothingSent();
    }

    // ---- filing status → client ----------------------------------------

    public function test_the_client_is_told_when_an_advisor_completes_their_filing_but_the_advisor_is_not(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['status' => 'completed'])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo(
            $order->client->user,
            ServiceOrderStatusChangedNotification::class,
            fn ($n) => $n->audience === 'client' && $n->order->status === 'completed' && $n->previousStatus === 'in_progress'
        );
        Notification::assertNotSentTo($advisor->user, ServiceOrderStatusChangedNotification::class);
    }

    public function test_the_advisor_hears_when_someone_else_changes_their_filing(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        $this->actingAs($this->makeUser('admin'))
            ->patch("/admin/service-orders/{$order->id}", ['status' => 'cancelled']);

        Notification::assertSentTo($advisor->user, ServiceOrderStatusChangedNotification::class,
            fn ($n) => $n->audience === 'advisor');
        Notification::assertSentTo($order->client->user, ServiceOrderStatusChangedNotification::class,
            fn ($n) => $n->audience === 'client' && $n->order->status === 'cancelled');
    }

    public function test_payment_landing_does_not_send_the_client_a_second_message_but_tells_the_advisor(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->unpaidOrder(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        // What Payment::markSuccessful() does to the order.
        $order->update(['paid' => true, 'status' => 'in_progress']);

        Notification::assertNotSentTo($order->client->user, ServiceOrderStatusChangedNotification::class);
        Notification::assertSentTo($advisor->user, ServiceOrderStatusChangedNotification::class);
    }

    public function test_saving_without_changing_the_status_sends_nothing(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['notes' => 'Working on it', 'status' => 'in_progress']);

        Notification::assertNothingSent();
    }

    public function test_resolving_a_case_gives_every_filing_a_bell_entry_but_sends_one_email(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        foreach (range(1, 3) as $i) {
            $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        }
        $client = $case->client->user;
        $this->resetNotifications();

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('status');

        Notification::assertSentToTimes($client, ServiceOrderStatusChangedNotification::class, 3);

        $withMail = Notification::sent($client, ServiceOrderStatusChangedNotification::class)
            ->filter(fn ($n) => $n->sendMail)
            ->count();
        $this->assertSame(1, $withMail);
    }

    public function test_the_client_link_points_at_the_case_or_the_standalone_order(): void
    {
        $case = $this->makeEngagement();
        $inCase = $this->makeOrder(['engagement' => $case]);
        $standalone = $this->makeOrder();
        $client = $case->client->user;

        $this->assertSame(
            url("/portal/business-registration/{$case->id}"),
            (new ServiceOrderStatusChangedNotification($inCase, 'in_progress', 'client'))->toArray($client)['url']
        );
        $this->assertSame(
            url("/portal/services/orders/{$standalone->id}"),
            (new ServiceOrderStatusChangedNotification($standalone, 'in_progress', 'client'))->toArray($standalone->client->user)['url']
        );
    }
}
