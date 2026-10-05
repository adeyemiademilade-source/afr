<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Picklist of advisor departments — see
 * 2026_09_16_000001_create_departments_table for why this exists
 * alongside advisors.department staying a plain nullable string column.
 */
class Department extends Model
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
