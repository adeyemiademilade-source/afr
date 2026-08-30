<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DomainNameSearch extends Model
{
    protected $fillable = [
        'domain',
        'available',
        'premium',
        'price',
        'succeeded',
        'provider',
        'user_id',
        'ip_address',
    ];

    protected $casts = [
        'available' => 'boolean',
        'premium' => 'boolean',
        'price' => 'decimal:2',
        'succeeded' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
