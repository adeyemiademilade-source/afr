<?php

namespace App\Notifications;

use App\Enums\UserRole;
use App\Models\OrderComment;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/**
 * A comment was left on an order's document or answer. Goes to staff
 * when the client writes, and back to the client when staff reply.
 * Mail/database only, same reasoning as ServiceOrderUnpaidNotification.
 */
class OrderCommentNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * @param  string  $audience  'staff' | 'client' — picks the link target
     * @param  string  $targetLabel  what was commented on (document name / question text)
     */
    public function __construct(
        public OrderComment $comment,
        public string $audience,
        public string $targetLabel,
    ) {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return ['database', 'mail'];
    }

    /**
     * Where "View order" goes. The staff-side link depends on who is reading:
     * an advisor works from My Cases (the admin order pages are not theirs),
     * everyone else from the admin order / engagement pages.
     */
    protected function url(mixed $notifiable = null): string
    {
        $advisor = $this->audience === 'staff'
            && $notifiable instanceof User
            && $notifiable->hasRole(UserRole::Agent->value);

        if ($this->comment->engagement_id) {
            $id = $this->comment->engagement_id;

            return match (true) {
                $advisor => url("/admin/my-cases/{$id}"),
                $this->audience === 'staff' => url("/admin/engagements/{$id}"),
                default => url("/portal/business-registration/{$id}"),
            };
        }

        $id = $this->comment->service_order_id;

        if ($advisor) {
            // A filing inside a case is worked from the case page.
            $engagementId = $this->comment->subject()?->engagement_id;

            return $engagementId ? url("/admin/my-cases/{$engagementId}") : url("/admin/my-cases/orders/{$id}");
        }

        return $this->audience === 'staff'
            ? url("/admin/service-orders/{$id}")
            : url("/portal/services/orders/{$id}");
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $reference = $this->comment->subject()?->reference ?? 'your order';

        return (new MailMessage)
            ->subject("New comment on {$reference}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line(($this->comment->author?->name ?? 'Someone')." commented on \"{$this->targetLabel}\" ({$reference}):")
            ->line(Str::limit($this->comment->body, 300))
            ->action('View order', $this->url($notifiable));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'order_comment',
            'service_order_id' => $this->comment->service_order_id,
            'engagement_id' => $this->comment->engagement_id,
            'reference' => $this->comment->subject()?->reference,
            'label' => $this->targetLabel,
            'author' => $this->comment->author?->name,
            'preview' => Str::limit($this->comment->body, 80),
            'audience' => $this->audience,
        ];
    }
}