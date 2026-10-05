<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Picklist of advisor job titles — see
 * 2026_09_16_000000_create_job_titles_table for why this exists
 * alongside advisors.title staying a plain string column.
 */
class JobTitle extends Model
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
