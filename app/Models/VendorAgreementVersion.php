<?php

namespace App\Models;

use App\Support\VendorAgreement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One published version of the vendor partnership agreement. The newest row
 * is the one in force (see App\Support\VendorAgreement::current()); older
 * rows stay as the record of what earlier vendors accepted.
 */
class VendorAgreementVersion extends Model
{
    protected $fillable = ['version', 'clauses', 'change_note', 'created_by'];

    protected $casts = [
        'clauses' => 'array',
    ];

    protected static function booted(): void
    {
        // Vendors read the current agreement on every visit to their
        // profile, so it is cached; any edit must drop that copy.
        static::saved(fn () => VendorAgreement::flush());
        static::deleted(fn () => VendorAgreement::flush());
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
