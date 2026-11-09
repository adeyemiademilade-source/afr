<?php

namespace App\Notifications;

use App\Models\JobAssignment;
use App\Notifications\Channels\SmsChannel;
use App\Notifications\Concerns\DescribesJobAssignable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to whoever assigned the job when the vendor accepts or declines it
 * (step 5). A decline needs action — the job has no vendor working on it
 * until it is reassigned — so it is worded accordingly.
 */
class JobAssignmentResponseNotification extends Notification implements ShouldQueue
{
    use DescribesJobAssignable;
    use Queueable;

    public function __construct(public JobAssignment $assignment)
    {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return ['database', 'mail', SmsChannel::class];
    }

    private function accepted(): bool
    {
        return $this->assignment->acceptance_status === 'accepted';
    }

    private function headline(): string
    {
        $vendor = $this->assignment->vendor?->name ?? 'The vendor';
        $job = $this->jobLabel($this->assignment);

        return $this->accepted()
            ? "{$vendor} accepted {$job}"
            : "{$vendor} declined {$job}";
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $message = (new MailMessage)
            ->subject($this->headline())
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line($this->headline() . '.');

        if (! $this->accepted()) {
            if ($this->assignment->decline_reason) {
                $message->line("Reason given: {$this->assignment->decline_reason}");
            }
            $message->line('The job has no vendor working on it until you reassign it.');
        }

        return $message->action('Open vendor', url('/admin/vendors/' . $this->assignment->vendor_id));
    }

    public function toSms(mixed $notifiable): string
    {
        return $this->headline() . '.';
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'job_assignment_response',
            'assignment_id' => $this->assignment->id,
            'vendor_id' => $this->assignment->vendor_id,
            'response' => $this->assignment->acceptance_status,
            'label' => $this->jobLabel($this->assignment),
            'headline' => $this->headline(),
        ];
    }
}
