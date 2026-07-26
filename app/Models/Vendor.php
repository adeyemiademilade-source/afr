<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vendor extends Model
{
    protected $fillable = [
        'user_id',
        'name',
        'contact_name',
        'email',
        'phone',
        'address',
        'category',
        'service_type',
        'payment_term',
        'notes',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    /**
     * The login account for this vendor, if one exists (role: 'vendor').
     * Nullable — a vendor record can exist before an account is invited/
     * created for it.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function jobAssignments(): HasMany
    {
        return $this->hasMany(JobAssignment::class);
    }
}