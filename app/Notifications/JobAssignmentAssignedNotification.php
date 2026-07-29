<?php

namespace App\Notifications;

use App\Models\JobAssignment;
use App\Notifications\Channels\SmsChannel;
use App\Notifications\Concerns\DescribesJobAssignable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class JobAssignmentAssignedNotification extends Notification implements ShouldQueue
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
        return (new MailMessage)
            ->subject("New job assigned: {$this->jobLabel($this->assignment)}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("You've been assigned a new job: {$this->jobLabel($this->assignment)}.")
            ->action('View my jobs', url('/admin/my-jobs'));
    }

    public function toSms(mixed $notifiable): string
    {
        return "New job assigned: {$this->jobLabel($this->assignment)}.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'job_assignment_assigned',
            'assignment_id' => $this->assignment->id,
            'assignable_type' => $this->assignment->assignable_type,
            'assignable_id' => $this->assignment->assignable_id,
            'label' => $this->jobLabel($this->assignment),
        ];
    }
}