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
 * Sent to the vendor when admin/staff change the scope or due date of a job
 * that was already assigned to them.
 */
class JobAssignmentTermsUpdatedNotification extends Notification implements ShouldQueue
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

    public function toMail(mixed $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject("Job updated: {$this->jobLabel($this->assignment)}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("The scope or delivery date of {$this->jobLabel($this->assignment)} has been updated.");

        if ($this->assignment->due_at) {
            $mail->line('Due: ' . $this->assignment->due_at->format('j M Y'));
        }

        return $mail->action('View my jobs', url('/admin/my-jobs'));
    }

    public function toSms(mixed $notifiable): string
    {
        return "Job updated: {$this->jobLabel($this->assignment)}. Please check the new scope and due date.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'job_assignment_terms_updated',
            'assignment_id' => $this->assignment->id,
            'assignable_type' => $this->assignment->assignable_type,
            'assignable_id' => $this->assignment->assignable_id,
            'label' => $this->jobLabel($this->assignment),
        ];
    }
}
