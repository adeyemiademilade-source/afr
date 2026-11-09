<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One message in a ticket's thread. Both parties see all of them.
 */
class TicketMessage extends Model
{
    public const AUTHOR_CLIENT = 'client';

    public const AUTHOR_STAFF = 'staff';

    protected $fillable = ['ticket_id', 'user_id', 'author_type', 'body'];

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(Ticket::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(TicketAttachment::class)->orderBy('id');
    }
}
