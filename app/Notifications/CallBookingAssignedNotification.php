<?php

namespace App\Notifications;

use App\Models\CallBooking;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to an advisor's user account when admin assigns them a call
 * booking (Admin\CallBookingController::assign()) — mirrors
 * JobAssignmentAssignedNotification's shape for vendors.
 */
class CallBookingAssignedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public CallBooking $booking)
    {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $when = $this->booking->scheduled_at?->format('D, j M Y \a\t g:i A') ?? 'a time to be confirmed';

        return (new MailMessage)
            ->subject("New call booking assigned: {$this->booking->name}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("You've been assigned a call with {$this->booking->name} ({$this->booking->email}), scheduled for {$when}.")
            ->when($this->booking->topic, fn ($mail) => $mail->line("Topic: {$this->booking->topic}"))
            ->when($this->booking->notes, fn ($mail) => $mail->line("Notes: {$this->booking->notes}"))
            ->action('View booking', $this->bookingUrl($notifiable));
    }

    /**
     * Advisors (the `agent` role) don't have the call-bookings module, so
     * /admin/call-bookings is a 403 for them — they get their own My Calls
     * page instead. Anyone else who can be assigned a call (an admin with
     * an advisor profile) keeps the full staff page.
     */
    private function bookingUrl(mixed $notifiable): string
    {
        $role = $notifiable->role instanceof \BackedEnum ? $notifiable->role->value : $notifiable->role;

        return $role === 'agent' ? url('/admin/my-calls') : url('/admin/call-bookings');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'call_booking_assigned',
            'call_booking_id' => $this->booking->id,
            'reference' => $this->booking->reference,
            'name' => $this->booking->name,
            'scheduled_at' => $this->booking->scheduled_at?->toIso8601String(),
            'url' => $this->bookingUrl($notifiable),
        ];
    }
}
