<?php

namespace App\Notifications;

use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Models\User;
use App\Support\Tickets;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/**
 * Everything that happens on a support ticket, emailed to the other side:
 *
 *  - 'created' — to the client as a confirmation, to the department as a
 *    new-ticket alert;
 *  - 'reply'   — a message in the thread, with its full text;
 *  - 'status'  — the ticket was resolved / closed / reopened / moved;
 *  - 'assigned' — staff only: the ticket was handed to this person.
 *
 * Mail and the in-app bell for users; mail only for the department's
 * shared inbox (an on-demand recipient with no account to hold a bell).
 */
class TicketActivityNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * @param  string  $event  'created' | 'reply' | 'status' | 'assigned'
     * @param  string  $audience  'staff' | 'client' — who is reading; picks the wording and link
     */
    public function __construct(
        public Ticket $ticket,
        public string $event,
        public string $audience,
        public ?TicketMessage $message = null,
    ) {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return $notifiable instanceof User ? ['database', 'mail'] : ['mail'];
    }

    protected function url(): string
    {
        return $this->audience === 'staff'
            ? url("/admin/tickets/{$this->ticket->id}")
            : url("/portal/support/{$this->ticket->id}");
    }

    protected function statusLabel(): string
    {
        return Tickets::statusLabels($this->audience === 'client')[$this->ticket->status] ?? ucfirst($this->ticket->status);
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $t = $this->ticket;
        $name = $notifiable instanceof User ? $notifiable->name : null;
        $department = $t->department?->name ?? 'our team';
        $author = $this->message?->author?->name ?? 'Someone';
        $body = $this->message ? Str::limit($this->message->body, 3000) : null;

        $mail = (new MailMessage)->greeting('Hi '.($name ?: 'there').',');

        if ($this->event === 'created' && $this->audience === 'client') {
            $mail->subject("[{$t->reference}] We've received your ticket: {$t->subject}")
                ->line("Thanks for contacting us. Your ticket has been sent to {$department} and someone will reply as soon as they can.")
                ->line("Reference: {$t->reference}")
                ->line('Here is what you sent:');
        } elseif ($this->event === 'created') {
            $clientName = $t->client?->name ?? 'A client';
            $mail->subject("[{$t->reference}] New ticket for {$department}: {$t->subject}")
                ->line("{$clientName} opened a ticket for {$department} ({$t->priority} priority).")
                ->line('Their message:');
        } elseif ($this->event === 'reply') {
            $mail->subject("Re: [{$t->reference}] {$t->subject}")
                ->line("{$author} replied on ticket {$t->reference}:");
        } elseif ($this->event === 'assigned') {
            $mail->subject("[{$t->reference}] Ticket assigned to you: {$t->subject}")
                ->line("Ticket {$t->reference} for {$department} has been assigned to you.");
        } else {
            $mail->subject("[{$t->reference}] Ticket status updated: {$this->statusLabel()}")
                ->line("Ticket {$t->reference} (\"{$t->subject}\") is now: {$this->statusLabel()}.");
        }

        if ($body !== null) {
            // Blockquote-style so the message stands apart from our wording.
            foreach (preg_split('/\R/', $body) as $line) {
                $mail->line('> '.$line);
            }
        }

        $files = $this->message?->attachments?->pluck('original_name')->all() ?? [];

        if ($files) {
            $mail->line('Attached: '.implode(', ', $files).' (open the ticket to view '.(count($files) === 1 ? 'it' : 'them').').');
        }

        return $mail->action('View ticket', $this->url());
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'ticket_activity',
            'event' => $this->event,
            'ticket_id' => $this->ticket->id,
            'reference' => $this->ticket->reference,
            'subject' => $this->ticket->subject,
            'status_label' => $this->statusLabel(),
            'author' => $this->message?->author?->name,
            'preview' => $this->message ? Str::limit($this->message->body, 80) : null,
            'audience' => $this->audience,
            'url' => $this->url(),
        ];
    }
}
