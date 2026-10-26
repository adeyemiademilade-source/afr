<?php

namespace App\Notifications;

use App\Models\CaseDiscussionMessage;
use App\Support\AdvisorLinks;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/**
 * Someone wrote in a case's internal discussion. Sent to the advisors who can
 * read the message (CaseDiscussion::recipients) — never the client, never the
 * author. Every message gets a bell entry; the email goes only on the first
 * message of a burst (CaseDiscussion::notify), so a back-and-forth doesn't fill
 * an inbox.
 */
class CaseDiscussionMessagePostedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public CaseDiscussionMessage $message, public bool $sendMail = true)
    {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return $this->sendMail ? ['database', 'mail'] : ['database'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("{$this->message->author_name} wrote on {$this->reference()}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$this->message->author_name} wrote in the discussion of {$this->reference()}:")
            ->line('"' . Str::limit($this->message->body, 300) . '"')
            ->action('Open discussion', $this->url($notifiable));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'case_message_posted',
            'author' => $this->message->author_name,
            'reference' => $this->reference(),
            'preview' => Str::limit($this->message->body, 140),
            'url' => $this->url($notifiable),
        ];
    }

    /** The case's reference, or the standalone order's. */
    private function reference(): string
    {
        return $this->message->engagement?->reference
            ?? $this->message->serviceOrder?->reference
            ?? 'a case';
    }

    /** A message about a filing inside a case opens the case page; a standalone order opens its own. */
    private function url(mixed $notifiable): string
    {
        if ($this->message->engagement) {
            return AdvisorLinks::engagement($notifiable, $this->message->engagement);
        }

        return $this->message->serviceOrder
            ? AdvisorLinks::order($notifiable, $this->message->serviceOrder)
            : url('/admin/my-cases');
    }
}
