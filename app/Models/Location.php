<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Location extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'name',
        'address_line',
        'city',
        'state',
        'country',
        'postal_code',
        'capacity',
        'is_active',
        'notes',
    ];

    protected $casts = [
        'capacity' => 'integer',
        'is_active' => 'boolean',
    ];

    /**
     * Virtual address orders currently assigned to this location.
     */
    public function virtualAddressOrders(): HasMany
    {
        return $this->hasMany(VirtualAddressOrder::class);
    }

    /**
     * The full, single-line address for display purposes.
     */
    public function getFullAddressAttribute(): string
    {
        return collect([$this->address_line, $this->city, $this->state, $this->postal_code, $this->country])
            ->filter()
            ->implode(', ');
    }
}
