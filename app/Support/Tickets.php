<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketAttachment;
use App\Models\TicketMessage;
use App\Models\User;
use App\Notifications\TicketActivityNotification;
use Illuminate\Support\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Notification;

/**
 * Everything the client portal and the admin side share about support
 * tickets: who is told about what, how a message moves a ticket's status,
 * and the JSON the thread pages render.
 *
 * Every message and every status change is emailed (and logged to the
 * in-app bell) to the other side. The client always gets mail; the
 * department side gets it at its members — or, when a department has no
 * members yet, at every admin and staff account — plus the department's
 * shared `support_email` when one is set.
 */
class Tickets
{
    /** At most this many files on one message, each at most this many kilobytes. */
    public const MAX_ATTACHMENTS = 5;

    public const MAX_ATTACHMENT_KB = 5120;

    /**
     * Validation rules for the optional files on a new ticket or a reply —
     * the same pdf / image types as document uploads, plus the Office
     * formats people tend to send a support team.
     *
     * @return array<string, array<int, string>>
     */
    public static function attachmentRules(): array
    {
        return [
            'attachments' => ['nullable', 'array', 'max:'.self::MAX_ATTACHMENTS],
            'attachments.*' => ['file', 'max:'.self::MAX_ATTACHMENT_KB, 'mimes:pdf,jpg,jpeg,png,doc,docx,xls,xlsx,txt'],
        ];
    }

    /**
     * Saves uploaded files against a message, on the private disk.
     *
     * @param  array<int, UploadedFile>  $files
     */
    protected static function storeAttachments(TicketMessage $message, array $files): void
    {
        foreach ($files as $file) {
            if (! $file instanceof UploadedFile || ! $file->isValid()) {
                continue;
            }

            $message->attachments()->create([
                'path' => $file->store('tickets/'.$message->ticket_id, 'local'),
                'original_name' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size_bytes' => $file->getSize(),
            ]);
        }
    }

    /**
     * Who works this ticket: its assignee, otherwise the department's
     * members, otherwise every admin and staff account (so a ticket is
     * never addressed to nobody).
     *
     * @return Collection<int, User>
     */
    public static function staffRecipients(Ticket $ticket): Collection
    {
        $active = fn ($query) => $query->whereNull('disabled_at');

        if ($ticket->assigned_to) {
            $assignee = User::query()->tap($active)->find($ticket->assigned_to);

            if ($assignee) {
                return collect([$assignee]);
            }
        }

        $members = $ticket->department
            ? $ticket->department->members()->tap($active)->get()
            : collect();

        if ($members->isNotEmpty()) {
            return $members;
        }

        return User::query()
            ->tap($active)
            ->whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])
            ->get();
    }

    /** Sends a notification to the department side: staff users plus the shared inbox. */
    protected static function notifyStaff(Ticket $ticket, string $event, ?TicketMessage $message = null): void
    {
        $recipients = self::staffRecipients($ticket);

        // Never email the person who just did the thing.
        if ($message) {
            $recipients = $recipients->reject(fn (User $u) => $u->id === $message->user_id);
        }

        $make = fn () => new TicketActivityNotification($ticket, $event, 'staff', $message);

        if ($recipients->isNotEmpty()) {
            Notification::send($recipients, $make());
        }

        $shared = $ticket->department?->support_email;

        if (filled($shared) && ! $recipients->contains(fn (User $u) => strcasecmp($u->email, $shared) === 0)) {
            Notification::route('mail', $shared)->notify($make());
        }
    }

    protected static function notifyClient(Ticket $ticket, string $event, ?TicketMessage $message = null): void
    {
        $client = $ticket->creator;

        if ($client) {
            $client->notify(new TicketActivityNotification($ticket, $event, 'client', $message));
        }
    }

    /**
     * Opens a ticket with its first message, and tells both sides:
     * the client gets a confirmation, the department a new-ticket alert.
     */
    public static function open(User $user, Department $department, string $subject, string $priority, string $body, array $files = []): Ticket
    {
        $ticket = DB::transaction(function () use ($user, $department, $subject, $priority, $body, $files) {
            $ticket = Ticket::create([
                'client_id' => $user->client->id,
                'user_id' => $user->id,
                'department_id' => $department->id,
                'subject' => $subject,
                'priority' => $priority,
                'status' => Ticket::STATUS_OPEN,
                'last_message_at' => now(),
                'last_message_by' => TicketMessage::AUTHOR_CLIENT,
            ]);

            $message = $ticket->messages()->create([
                'user_id' => $user->id,
                'author_type' => TicketMessage::AUTHOR_CLIENT,
                'body' => $body,
            ]);

            self::storeAttachments($message, $files);

            return $ticket;
        });

        $ticket->load(['department', 'creator', 'client', 'messages.author', 'messages.attachments']);
        $first = $ticket->messages->first();

        self::notifyClient($ticket, 'created', $first);
        self::notifyStaff($ticket, 'created', $first);

        return $ticket;
    }

    /**
     * Adds a reply from either side. A client's reply puts the ticket back
     * in the department's queue (reopening a resolved one); a department's
     * reply hands it back to the client, and claims the ticket for the
     * replier if nobody had it.
     */
    public static function reply(Ticket $ticket, User $author, string $body, string $authorType, array $files = []): TicketMessage
    {
        $message = DB::transaction(function () use ($ticket, $author, $body, $authorType, $files) {
            $message = $ticket->messages()->create([
                'user_id' => $author->id,
                'author_type' => $authorType,
                'body' => $body,
            ]);

            self::storeAttachments($message, $files);

            $changes = ['last_message_at' => now(), 'last_message_by' => $authorType];

            if ($authorType === TicketMessage::AUTHOR_CLIENT) {
                if (in_array($ticket->status, [Ticket::STATUS_AWAITING_CLIENT, Ticket::STATUS_RESOLVED], true)) {
                    $changes['status'] = Ticket::STATUS_OPEN;
                    $changes['resolved_at'] = null;
                }
            } else {
                if ($ticket->isActive()) {
                    $changes['status'] = Ticket::STATUS_AWAITING_CLIENT;
                }

                if (! $ticket->assigned_to) {
                    $changes['assigned_to'] = $author->id;
                }
            }

            $ticket->forceFill($changes)->save();

            return $message;
        });

        $ticket->load(['department', 'creator', 'client', 'assignee']);
        $message->setRelation('author', $author);
        $message->load('attachments');

        if ($authorType === TicketMessage::AUTHOR_CLIENT) {
            self::notifyStaff($ticket, 'reply', $message);
        } else {
            self::notifyClient($ticket, 'reply', $message);
        }

        return $message;
    }

    /**
     * Moves a ticket to a new status and emails the client about it. $actor
     * is who did it: the client (closing / reopening their own ticket) or a
     * staff member. The other side is the one who is told.
     */
    public static function setStatus(Ticket $ticket, string $status, User $actor, bool $byClient): void
    {
        if ($ticket->status === $status || ! array_key_exists($status, Ticket::STATUSES)) {
            return;
        }

        $changes = ['status' => $status];

        $changes['resolved_at'] = $status === Ticket::STATUS_RESOLVED ? now() : null;
        $changes['closed_at'] = $status === Ticket::STATUS_CLOSED ? now() : null;

        // A client bringing a ticket back puts it in the department's queue.
        if ($byClient && $status === Ticket::STATUS_OPEN) {
            $changes['last_message_by'] = TicketMessage::AUTHOR_CLIENT;
            $changes['last_message_at'] = now();
        }

        $ticket->forceFill($changes)->save();
        $ticket->load(['department', 'creator', 'client', 'assignee']);

        if ($byClient) {
            self::notifyStaff($ticket, 'status');
        } else {
            self::notifyClient($ticket, 'status');
        }
    }

    /**
     * Tells a staff member a ticket was handed to them (not the one who did it).
     */
    public static function notifyAssigned(Ticket $ticket, User $assignee, User $by): void
    {
        if ($assignee->id === $by->id) {
            return;
        }

        $ticket->load(['department', 'creator', 'client']);
        $assignee->notify(new TicketActivityNotification($ticket, 'assigned', 'staff'));
    }

    /**
     * Clears this user's unread bell entries for a ticket — called when
     * they open it, so the sidebar badge doesn't outlive the reading.
     */
    public static function markRead(User $user, Ticket $ticket): void
    {
        $user->unreadNotifications
            ->where('type', TicketActivityNotification::class)
            ->filter(fn ($n) => (int) ($n->data['ticket_id'] ?? 0) === $ticket->id)
            ->each->markAsRead();
    }

    /**
     * Status labels. The client's "Awaiting your reply" reads wrongly from
     * the department's side, so the two have separate wording.
     *
     * @return array<string, string>
     */
    public static function statusLabels(bool $forClient): array
    {
        $labels = Ticket::STATUSES;

        if (! $forClient) {
            $labels[Ticket::STATUS_AWAITING_CLIENT] = 'Awaiting client';
        }

        return $labels;
    }

    /**
     * The thread as the pages render it. Same shape for both sides; only
     * `is_mine` differs.
     *
     * Attachment links point at the viewer's own side's download route.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function messages(Ticket $ticket, User $viewer, bool $forClient): array
    {
        $route = $forClient ? 'portal.support.attachments.show' : 'admin.tickets.attachments.show';

        return $ticket->messages()->with(['author:id,name', 'attachments'])->get()->map(fn (TicketMessage $m) => [
            'id' => $m->id,
            'body' => $m->body,
            'created_at' => $m->created_at?->toIso8601String(),
            'author' => $m->author?->name ?? 'Former user',
            'is_staff' => $m->author_type === TicketMessage::AUTHOR_STAFF,
            'is_mine' => $m->user_id === $viewer->id,
            'attachments' => $m->attachments->map(fn (TicketAttachment $a) => [
                'id' => $a->id,
                'name' => $a->original_name,
                'size' => (int) $a->size_bytes,
                'mime' => $a->mime_type,
                'url' => route($route, [$ticket->id, $a->id]),
            ])->all(),
        ])->all();
    }

    /**
     * One ticket as a list row / header.
     *
     * @return array<string, mixed>
     */
    public static function row(Ticket $ticket, bool $forClient): array
    {
        $labels = self::statusLabels($forClient);

        return [
            'id' => $ticket->id,
            'reference' => $ticket->reference,
            'subject' => $ticket->subject,
            'status' => $ticket->status,
            'status_label' => $labels[$ticket->status] ?? ucfirst($ticket->status),
            'priority' => $ticket->priority,
            'priority_label' => Ticket::PRIORITIES[$ticket->priority] ?? ucfirst($ticket->priority),
            'department' => $ticket->department?->name,
            'department_id' => $ticket->department_id,
            'assignee' => $ticket->assignee?->name,
            'assigned_to' => $ticket->assigned_to,
            'client' => $ticket->client ? ['id' => $ticket->client->id, 'name' => $ticket->client->name, 'reference' => $ticket->client->reference] : null,
            'last_message_at' => $ticket->last_message_at?->toIso8601String(),
            'last_message_by' => $ticket->last_message_by,
            'created_at' => $ticket->created_at?->toIso8601String(),
            'closed' => $ticket->isClosed(),
        ];
    }

    /**
     * Streams an attachment inline from the private disk. The caller has
     * already checked who is asking; this only makes sure the file really
     * belongs to the ticket in the URL.
     */
    public static function download(Ticket $ticket, TicketAttachment $attachment)
    {
        abort_unless($attachment->message?->ticket_id === $ticket->id, 404);
        abort_unless(Storage::disk('local')->exists($attachment->path), 404);

        return Storage::disk('local')->response($attachment->path, $attachment->original_name, [
            'Content-Type' => $attachment->mime_type ?: 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
