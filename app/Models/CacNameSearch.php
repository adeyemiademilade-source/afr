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
        'succeeded',
        'provider',
        'user_id',
        'ip_address',
    ];

    protected $casts = [
        'available' => 'boolean',
        'similar' => 'array',
        'succeeded' => 'boolean',
    ];

    /**
     * Null when the record was created by a guest (the public search
     * widget doesn't require auth) rather than a logged-in client.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}