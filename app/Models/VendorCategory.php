<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Picklist backing vendors.category — see
 * 2026_09_16_000003_create_vendor_categories_table.
 */
class VendorCategory extends Model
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
