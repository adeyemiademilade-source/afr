<?php

namespace App\Notifications;

use App\Models\JobAssignment;
use App\Notifications\Channels\SmsChannel;
use App\Notifications\Concerns\DescribesJobAssignable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class JobAssignmentStatusChangedNotification extends Notification implements ShouldQueue
{
    use DescribesJobAssignable;
    use Queueable;

    public function __construct(
        public JobAssignment $assignment,
        public string $previousStatus,
        public string $newStatus,
    ) {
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
        $label = $this->jobLabel($this->assignment);

        $mail = (new MailMessage)
            ->subject("{$label} is now {$this->newStatus}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$label} changed status from \"{$this->previousStatus}\" to \"{$this->newStatus}\".");

        if ($this->newStatus === 'completed' && $this->assignment->progress_notes) {
            $mail->line('Notes: ' . $this->assignment->progress_notes);
        }

        return $mail->action('View job', url('/admin/my-jobs'));
    }

    public function toSms(mixed $notifiable): string
    {
        return "{$this->jobLabel($this->assignment)}: status changed to {$this->newStatus}.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'job_assignment_status_changed',
            'assignment_id' => $this->assignment->id,
            'assignable_type' => $this->assignment->assignable_type,
            'assignable_id' => $this->assignment->assignable_id,
            'label' => $this->jobLabel($this->assignment),
            'previous_status' => $this->previousStatus,
            'new_status' => $this->newStatus,
        ];
    }
}