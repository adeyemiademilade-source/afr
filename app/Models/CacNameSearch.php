<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CacNameSearch extends Model
{
    protected $fillable = [
        'name',
        'entity_type',
        'available',
        'similar',
        'api_response',
        'cost',
        'succeeded',
        'provider',
        'user_id',
        'ip_address',
        'visitor_token',
        'source',
    ];

    protected $casts = [
        'available' => 'boolean',
        'similar' => 'array',
        'api_response' => 'array',
        'cost' => 'decimal:2',
        'succeeded' => 'boolean',
    ];

    /** Display name of a provider driver id (prembly, mono, interswitch, vas_premium). */
    public static function providerLabel(?string $provider): string
    {
        return match ($provider) {
            'vas_premium' => 'VAS Premium',
            null, '' => 'Unknown',
            default => ucfirst($provider),
        };
    }

    /**
     * Null when the record was created by a guest (the public search
     * widget doesn't require auth) rather than a logged-in client.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}