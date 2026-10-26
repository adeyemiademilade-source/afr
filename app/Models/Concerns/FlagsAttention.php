<?php

namespace App\Models\Concerns;

/**
 * Lets a model say "this row needs somebody's attention, and why".
 *
 * The rule lives in ONE place per model — attentionReason() for a loaded row
 * and scopeNeedsAttention() for counting — so the red sidebar count and the
 * highlighted table rows can never disagree. Keep the two in step.
 *
 * Deliberately NOT in $appends: client-facing payloads serialise some of
 * these models, and the flag is staff-only. Admin index controllers opt in
 * with App\Support\Attention::flag().
 */
trait FlagsAttention
{
    /** Short human reason, or null when the row is fine. Read only own columns. */
    abstract public function attentionReason(): ?string;

    public function getNeedsAttentionAttribute(): bool
    {
        return $this->attentionReason() !== null;
    }

    public function getAttentionReasonAttribute(): ?string
    {
        return $this->attentionReason();
    }
}
