<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A file attached to one message in a ticket's thread. The file itself is
 * on the private 'local' disk — see App\Support\Tickets::storeAttachments().
 */
class TicketAttachment extends Model
{
    protected $fillable = ['ticket_message_id', 'path', 'original_name', 'mime_type', 'size_bytes'];

    public function message(): BelongsTo
    {
        return $this->belongsTo(TicketMessage::class, 'ticket_message_id');
    }
}
