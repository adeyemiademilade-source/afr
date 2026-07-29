<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GuestMessage extends Model
{
    protected $fillable = ['guest_conversation_id', 'sender_type', 'sender_advisor_id', 'body'];

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(GuestConversation::class, 'guest_conversation_id');
    }

    public function senderAdvisor(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'sender_advisor_id');
    }
}