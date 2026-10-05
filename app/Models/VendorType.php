<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Picklist backing vendors.service_type — see
 * 2026_09_16_000002_create_vendor_types_table.
 */
class VendorType extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];
}
