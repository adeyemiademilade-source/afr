<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Models\User;
use App\Notifications\TicketActivityNotification;
use App\Support\Tickets;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Customer-service tickets: a client writes to a department, both sides
 * see one thread, and every message / status change is emailed to the
 * other side (App\Support\Tickets + TicketActivityNotification).
 */
class SupportTicketTest extends AdvisorPortalTestCase
{
    protected function makeDepartment(string $name = 'Compliance', array $attrs = []): Department
    {
        return Department::create(array_merge([
            'name' => $name,
            'slug' => str($name)->slug()->toString() . '-' . $this->next(),
            'is_active' => true,
            'accepts_tickets' => true,
        ], $attrs));
    }

    protected function openTicket(?Department $department = null): Ticket
    {
        $client = $this->makeClient();

        return Tickets::open(
            $client->user,
            $department ?? $this->makeDepartment(),
            'Cannot upload my CAC form',
            'normal',
            'The upload button spins forever.',
        );
    }

    public function test_a_client_can_send_a_ticket_to_a_department_and_both_sides_are_emailed(): void
    {
        $admin = $this->makeUser('admin');
        $client = $this->makeClient();
        $department = $this->makeDepartment();

        $this->actingAs($client->user)
            ->post(route('portal.support.store'), [
                'department_id' => $department->id,
                'subject' => 'Invoice question',
                'priority' => 'high',
                'body' => 'I was charged twice.',
            ])
            ->assertRedirect();

        $ticket = Ticket::firstOrFail();
        $this->assertSame($client->id, $ticket->client_id);
        $this->assertSame($department->id, $ticket->department_id);
        $this->assertSame('open', $ticket->status);
        $this->assertStringStartsWith('TKT-', $ticket->reference);
        $this->assertSame('I was charged twice.', $ticket->messages()->first()->body);

        // The client gets a confirmation...
        Notification::assertSentTo($client->user, TicketActivityNotification::class,
            fn ($n) => $n->event === 'created' && $n->audience === 'client');
        // ...and, with nobody assigned to the department, admin is alerted.
        Notification::assertSentTo($admin, TicketActivityNotification::class,
            fn ($n) => $n->event === 'created' && $n->audience === 'staff');
    }

    public function test_a_client_cannot_pick_a_department_that_does_not_take_tickets(): void
    {
        $client = $this->makeClient();
        $closed = $this->makeDepartment('Leadership', ['accepts_tickets' => false]);

        $this->actingAs($client->user)
            ->post(route('portal.support.store'), [
                'department_id' => $closed->id,
                'subject' => 'Hello',
                'priority' => 'normal',
                'body' => 'Hi',
            ])
            ->assertSessionHasErrors('department_id');

        $this->assertSame(0, Ticket::count());
    }

    public function test_a_client_only_sees_their_own_tickets(): void
    {
        $ticket = $this->openTicket();
        $stranger = $this->makeClient();

        $this->actingAs($stranger->user)->get(route('portal.support.show', $ticket))->assertForbidden();
        $this->actingAs($stranger->user)
            ->post(route('portal.support.reply', $ticket), ['body' => 'Let me in'])
            ->assertForbidden();

        $this->actingAs($ticket->creator)->get(route('portal.support.show', $ticket))->assertOk();
        $this->actingAs($ticket->creator)->get(route('portal.support.index'))->assertOk();
    }

    public function test_a_staff_reply_is_shown_to_the_client_and_emailed_in_full(): void
    {
        $staff = $this->makeUser('staff');
        $ticket = $this->openTicket();
        Notification::fake();

        $this->actingAs($staff)
            ->post(route('admin.tickets.reply', $ticket), ['body' => "Please retry now.\nWe fixed it."])
            ->assertRedirect();

        $ticket->refresh();
        $this->assertSame('awaiting_client', $ticket->status);
        $this->assertSame($staff->id, $ticket->assigned_to);
        $this->assertSame('staff', $ticket->last_message_by);

        $message = $ticket->messages()->get()->last();
        $this->assertSame('staff', $message->author_type);

        Notification::assertSentTo($ticket->creator, TicketActivityNotification::class, function ($n) use ($ticket) {
            if ($n->event !== 'reply' || $n->audience !== 'client') {
                return false;
            }

            // The email carries the whole message, not a teaser.
            $mail = $n->toMail($ticket->creator);
            $lines = implode("\n", $mail->introLines);

            return str_contains($lines, '> Please retry now.')
                && str_contains($lines, '> We fixed it.')
                && str_contains($mail->subject, $ticket->reference);
        });

        // The client sees the same thread.
        $this->actingAs($ticket->creator)->get(route('portal.support.show', $ticket))->assertOk();
        $this->assertCount(2, $ticket->messages);
    }

    public function test_a_client_reply_reopens_the_ticket_and_notifies_the_assignee(): void
    {
        $staff = $this->makeUser('staff');
        $ticket = $this->openTicket();
        $ticket->forceFill(['status' => 'awaiting_client', 'assigned_to' => $staff->id, 'last_message_by' => 'staff'])->save();
        Notification::fake();

        $this->actingAs($ticket->creator)
            ->post(route('portal.support.reply', $ticket), ['body' => 'Still failing.'])
            ->assertRedirect();

        $this->assertSame('open', $ticket->fresh()->status);
        $this->assertSame('client', $ticket->fresh()->last_message_by);

        Notification::assertSentTo($staff, TicketActivityNotification::class,
            fn ($n) => $n->event === 'reply' && $n->audience === 'staff');
    }

    public function test_changing_the_status_emails_the_client(): void
    {
        $admin = $this->makeUser('admin');
        $ticket = $this->openTicket();
        Notification::fake();

        $this->actingAs($admin)
            ->patch(route('admin.tickets.update', $ticket), ['status' => 'resolved'])
            ->assertRedirect();

        $this->assertSame('resolved', $ticket->fresh()->status);
        $this->assertNotNull($ticket->fresh()->resolved_at);

        Notification::assertSentTo($ticket->creator, TicketActivityNotification::class,
            fn ($n) => $n->event === 'status' && $n->audience === 'client');
    }

    public function test_a_closed_ticket_takes_no_replies_until_it_is_reopened(): void
    {
        $ticket = $this->openTicket();
        $client = $ticket->creator;

        $this->actingAs($client)->patch(route('portal.support.close', $ticket))->assertRedirect();
        $this->assertTrue($ticket->fresh()->isClosed());

        $this->actingAs($client)->post(route('portal.support.reply', $ticket), ['body' => 'Hello?'])
            ->assertSessionHas('error');
        $this->assertSame(1, $ticket->messages()->count());

        $this->actingAs($client)->patch(route('portal.support.reopen', $ticket))->assertRedirect();
        $this->assertSame('open', $ticket->fresh()->status);

        $this->actingAs($client)->post(route('portal.support.reply', $ticket), ['body' => 'Hello again'])
            ->assertSessionMissing('error');
        $this->assertSame(2, $ticket->messages()->count());
    }

    public function test_staff_only_see_tickets_for_their_own_departments(): void
    {
        $mine = $this->makeDepartment('Compliance');
        $other = $this->makeDepartment('Technology');
        $orphan = $this->makeDepartment('Creative'); // nobody attached

        $member = $this->makeUser('staff');
        $mine->members()->attach($member);
        $otherMember = $this->makeUser('staff');
        $other->members()->attach($otherMember);
        $floating = $this->makeUser('staff'); // in no department

        $inMine = $this->openTicket($mine);
        $inOther = $this->openTicket($other);
        $inOrphan = $this->openTicket($orphan);

        // Department members reach their own queue and nobody else's.
        $this->actingAs($member)->get(route('admin.tickets.show', $inMine))->assertOk();
        $this->actingAs($member)->get(route('admin.tickets.show', $inOther))->assertForbidden();

        // Staff outside every department only cover departments nobody works.
        $this->actingAs($floating)->get(route('admin.tickets.show', $inOrphan))->assertOk();
        $this->actingAs($floating)->get(route('admin.tickets.show', $inMine))->assertForbidden();

        // Admin sees everything.
        $admin = $this->makeUser('admin');
        foreach ([$inMine, $inOther, $inOrphan] as $t) {
            $this->actingAs($admin)->get(route('admin.tickets.show', $t))->assertOk();
        }

        // An advisor sees a ticket once it's assigned to them.
        $advisor = $this->makeUser('agent');
        $this->actingAs($advisor)->get(route('admin.tickets.show', $inOther))->assertForbidden();
        $inOther->forceFill(['assigned_to' => $advisor->id])->save();
        $this->actingAs($advisor)->get(route('admin.tickets.show', $inOther))->assertOk();
    }

    public function test_a_new_ticket_goes_to_the_department_members_and_its_shared_inbox(): void
    {
        $department = $this->makeDepartment('Compliance', ['support_email' => 'compliance@example.test']);
        $member = $this->makeUser('staff');
        $department->members()->attach($member);
        $bystander = $this->makeUser('staff');
        $admin = $this->makeUser('admin');
        $client = $this->makeClient();
        Notification::fake();

        Tickets::open($client->user, $department, 'Need a certificate', 'normal', 'Please advise.');

        Notification::assertSentTo($member, TicketActivityNotification::class, fn ($n) => $n->audience === 'staff');
        Notification::assertNotSentTo($bystander, TicketActivityNotification::class);
        Notification::assertNotSentTo($admin, TicketActivityNotification::class);
        Notification::assertSentOnDemand(TicketActivityNotification::class,
            fn ($n, $channels, $notifiable) => $notifiable->routes['mail'] === 'compliance@example.test'
                && $channels === ['mail']);
    }

    public function test_admin_can_set_up_a_department_but_staff_cannot(): void
    {
        $department = $this->makeDepartment();
        $worker = $this->makeUser('staff');
        $payload = ['accepts_tickets' => false, 'support_email' => 'help@example.test', 'member_ids' => [$worker->id]];

        $this->actingAs($worker)
            ->patch(route('admin.tickets.departments.update', $department), $payload)
            ->assertForbidden();

        $this->actingAs($this->makeUser('admin'))
            ->patch(route('admin.tickets.departments.update', $department), $payload)
            ->assertRedirect();

        $department->refresh();
        $this->assertFalse($department->accepts_tickets);
        $this->assertSame('help@example.test', $department->support_email);
        $this->assertSame([$worker->id], $department->members()->pluck('users.id')->all());
    }

    public function test_assigning_a_ticket_tells_the_new_owner(): void
    {
        $admin = $this->makeUser('admin');
        $owner = $this->makeUser('staff');
        $ticket = $this->openTicket();
        Notification::fake();

        $this->actingAs($admin)
            ->patch(route('admin.tickets.update', $ticket), ['assigned_to' => $owner->id])
            ->assertRedirect();

        $this->assertSame($owner->id, $ticket->fresh()->assigned_to);
        Notification::assertSentTo($owner, TicketActivityNotification::class, fn ($n) => $n->event === 'assigned');
    }

    public function test_files_can_be_attached_to_a_ticket_and_a_reply_and_both_sides_can_open_them(): void
    {
        Storage::fake('local');
        $admin = $this->makeUser('admin');
        $client = $this->makeClient();
        $department = $this->makeDepartment();

        $this->actingAs($client->user)
            ->post(route('portal.support.store'), [
                'department_id' => $department->id,
                'subject' => 'Upload problem',
                'priority' => 'normal',
                'body' => 'Screenshot attached.',
                'attachments' => [UploadedFile::fake()->create('screenshot.png', 200, 'image/png')],
            ])
            ->assertRedirect();

        $ticket = Ticket::firstOrFail();
        $attachment = $ticket->messages()->firstOrFail()->attachments()->firstOrFail();
        $this->assertSame('screenshot.png', $attachment->original_name);
        Storage::disk('local')->assertExists($attachment->path);

        // The staff reply can carry a file too.
        $this->actingAs($admin)
            ->post(route('admin.tickets.reply', $ticket), [
                'body' => 'Here is the guide.',
                'attachments' => [UploadedFile::fake()->create('guide.pdf', 50, 'application/pdf')],
            ])
            ->assertRedirect();
        $this->assertSame(2, \App\Models\TicketAttachment::count());

        // Each side opens files through its own route.
        $this->actingAs($client->user)
            ->get(route('portal.support.attachments.show', [$ticket, $attachment]))->assertOk();
        $this->actingAs($admin)
            ->get(route('admin.tickets.attachments.show', [$ticket, $attachment]))->assertOk();
    }

    public function test_attachments_are_not_served_to_other_clients_or_through_another_ticket(): void
    {
        Storage::fake('local');
        $ticket = $this->openTicket();
        $this->actingAs($ticket->creator)
            ->post(route('portal.support.reply', $ticket), [
                'body' => 'See file.',
                'attachments' => [UploadedFile::fake()->create('invoice.pdf', 30, 'application/pdf')],
            ])->assertRedirect();
        $attachment = \App\Models\TicketAttachment::firstOrFail();

        $stranger = $this->makeClient();
        $this->actingAs($stranger->user)
            ->get(route('portal.support.attachments.show', [$ticket, $attachment]))->assertForbidden();

        // A file can't be fetched by pairing it with a ticket it isn't on.
        $mine = $this->openTicket();
        $this->actingAs($mine->creator)
            ->get(route('portal.support.attachments.show', [$mine, $attachment]))->assertNotFound();

        // Staff outside the ticket's department are turned away too.
        $department = $ticket->department;
        $department->members()->attach($this->makeUser('staff'));
        $outsider = $this->makeUser('staff');
        $this->actingAs($outsider)
            ->get(route('admin.tickets.attachments.show', [$ticket, $attachment]))->assertForbidden();
    }

    public function test_only_sensible_files_are_accepted(): void
    {
        Storage::fake('local');
        $ticket = $this->openTicket();
        $client = $ticket->creator;

        $this->actingAs($client)
            ->post(route('portal.support.reply', $ticket), [
                'body' => 'Try this.',
                'attachments' => [UploadedFile::fake()->create('run.exe', 10)],
            ])
            ->assertSessionHasErrors('attachments.0');

        $this->actingAs($client)
            ->post(route('portal.support.reply', $ticket), [
                'body' => 'Too big.',
                'attachments' => [UploadedFile::fake()->create('huge.pdf', 6000, 'application/pdf')],
            ])
            ->assertSessionHasErrors('attachments.0');

        $this->actingAs($client)
            ->post(route('portal.support.reply', $ticket), [
                'body' => 'Too many.',
                'attachments' => array_map(
                    fn ($i) => UploadedFile::fake()->create("f{$i}.pdf", 5, 'application/pdf'),
                    range(1, 6)
                ),
            ])
            ->assertSessionHasErrors('attachments');

        $this->assertSame(1, $ticket->messages()->count());
    }

    public function test_the_email_names_the_attached_files(): void
    {
        Storage::fake('local');
        $staff = $this->makeUser('staff');
        $ticket = $this->openTicket();
        Notification::fake();

        $this->actingAs($staff)
            ->post(route('admin.tickets.reply', $ticket), [
                'body' => 'Form attached.',
                'attachments' => [UploadedFile::fake()->create('form.pdf', 20, 'application/pdf')],
            ])->assertRedirect();

        Notification::assertSentTo($ticket->creator, TicketActivityNotification::class, function ($n) use ($ticket) {
            return str_contains(implode("\n", $n->toMail($ticket->creator)->introLines), 'Attached: form.pdf');
        });
    }
}
