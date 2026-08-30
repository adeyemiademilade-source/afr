<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class DomainTldPrice extends Model
{
    protected $fillable = ['tld', 'label', 'price', 'active', 'sort_order'];

    protected $casts = [
        'price' => 'decimal:2',
        'active' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('active', true);
    }

    /**
     * Standard (non-premium) registration price for a fully-qualified
     * domain, matched by the longest configured TLD suffix — so both
     * "adaeza.com.ng" (tld "com.ng") and a hypothetical "adaeza.ng" (tld
     * "ng") resolve to the right row rather than the shorter one
     * shadowing the longer, more specific one.
     */
    public static function priceFor(string $domain): ?float
    {
        $domain = strtolower($domain);

        $match = static::query()->active()->get()
            ->filter(fn (self $row) => Str::endsWith($domain, '.'.$row->tld))
            ->sortByDesc(fn (self $row) => strlen($row->tld))
            ->first();

        return $match?->price !== null ? (float) $match->price : null;
    }
}
