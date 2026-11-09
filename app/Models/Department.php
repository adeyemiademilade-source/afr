<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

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
        'accepts_tickets',
        'support_email',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'accepts_tickets' => 'boolean',
        'sort_order' => 'integer',
    ];

    /** Staff / advisors who work this department's support tickets. */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withTimestamps();
    }
}
