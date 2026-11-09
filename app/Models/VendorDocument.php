<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A supporting document a vendor uploaded for screening — registration
 * certificate, professional licence, CV and so on. Stored on the 'local'
 * disk (never public); served only through Admin\VendorController::document()
 * / VendorOnboardingController::document().
 */
class VendorDocument extends Model
{
    protected $fillable = [
        'vendor_id',
        'file_path',
        'original_filename',
        'mime_type',
        'size_bytes',
    ];

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }
}
