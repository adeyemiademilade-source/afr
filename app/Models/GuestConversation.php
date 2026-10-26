<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GuestConversation extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    protected $fillable = ['name', 'email', 'visitor_token', 'status', 'claimed_by_advisor_id', 'last_message_at'];

    protected $casts = ['last_message_at' => 'datetime'];

    public function claimedBy(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'claimed_by_advisor_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(GuestMessage::class);
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['status'] ?? null) === 'open' ? 'Waiting for an advisor' : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('status', 'open');
    }
}
