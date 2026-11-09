<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A client's support ticket, addressed to one department. The thread
 * (TicketMessage) is visible to both the client and the department.
 */
class Ticket extends Model
{
    use HasReference;

    public const STATUS_OPEN = 'open';

    public const STATUS_IN_PROGRESS = 'in_progress';

    public const STATUS_AWAITING_CLIENT = 'awaiting_client';

    public const STATUS_RESOLVED = 'resolved';

    public const STATUS_CLOSED = 'closed';

    public const STATUSES = [
        self::STATUS_OPEN => 'Open',
        self::STATUS_IN_PROGRESS => 'In progress',
        self::STATUS_AWAITING_CLIENT => 'Awaiting your reply',
        self::STATUS_RESOLVED => 'Resolved',
        self::STATUS_CLOSED => 'Closed',
    ];

    public const PRIORITIES = [
        'low' => 'Low',
        'normal' => 'Normal',
        'high' => 'High',
        'urgent' => 'Urgent',
    ];

    protected $fillable = [
        'reference', 'client_id', 'user_id', 'department_id', 'assigned_to',
        'subject', 'priority', 'status',
        'last_message_at', 'last_message_by', 'resolved_at', 'closed_at',
    ];

    protected $casts = [
        'last_message_at' => 'datetime',
        'resolved_at' => 'datetime',
        'closed_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'TKT';
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(TicketMessage::class)->orderBy('id');
    }

    public function isClosed(): bool
    {
        return $this->status === self::STATUS_CLOSED;
    }

    /** Still being worked: anything that isn't resolved or closed. */
    public function isActive(): bool
    {
        return ! in_array($this->status, [self::STATUS_RESOLVED, self::STATUS_CLOSED], true);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereNotIn('status', [self::STATUS_RESOLVED, self::STATUS_CLOSED]);
    }

    /** The ball is in the department's court. */
    public function scopeAwaitingStaff(Builder $query): Builder
    {
        return $query->whereIn('status', [self::STATUS_OPEN, self::STATUS_IN_PROGRESS])
            ->where(fn (Builder $q) => $q->where('last_message_by', 'client')->orWhereNull('last_message_by'));
    }

    /**
     * The tickets this staff member / advisor may work: everything for
     * admin; otherwise the ones assigned to them, those in a department
     * they belong to, and — for staff — those in a department nobody has
     * been attached to yet (the fallback recipients, see Tickets::staffRecipients).
     */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->hasRole(UserRole::Admin->value)) {
            return $query;
        }

        return $query->where(function (Builder $q) use ($user) {
            $q->where('assigned_to', $user->id)
                ->orWhereIn('department_id', function ($sub) use ($user) {
                    $sub->select('department_id')->from('department_user')->where('user_id', $user->id);
                });

            if ($user->hasRole(UserRole::Staff->value)) {
                $q->orWhereNotIn('department_id', function ($sub) {
                    $sub->select('department_id')->from('department_user');
                });
            }
        });
    }
}
