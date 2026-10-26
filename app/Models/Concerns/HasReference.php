<?php

namespace App\Models\Concerns;

trait HasReference
{
    /**
     * Boot the trait, hooking into model creation to auto-populate the
     * reference column when it isn't explicitly set.
     */
    protected static function bootHasReference(): void
    {
        static::creating(function ($model) {
            if (empty($model->reference)) {
                $model->reference = $model->generateReference();
            }
        });
    }

    /**
     * Build the next sequential reference, e.g. "CLT-014".
     *
     * Note: max(id) + 1 is fine for seeding/demo data but isn't safe under
     * concurrent writes (two requests could compute the same number before
     * either row is committed). For production, swap this for a DB sequence
     * or a dedicated counters table with a locking increment.
     */
    protected function generateReference(): string
    {
        // Count soft-deleted rows too: their references still occupy the
        // unique index, so skipping them re-issues a taken reference.
        $query = in_array(\Illuminate\Database\Eloquent\SoftDeletes::class, class_uses_recursive(static::class), true)
            ? static::withTrashed()
            : static::query();

        $next = (int) ($query->max('id') ?? 0) + 1;

        return sprintf('%s-%03d', static::referencePrefix(), $next);
    }

    /**
     * The prefix used for this model's reference, e.g. "CLT", "ENG", "PAY".
     */
    abstract protected static function referencePrefix(): string;
}