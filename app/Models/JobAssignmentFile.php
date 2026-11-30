<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobAssignmentFile extends Model
{
    protected $fillable = [
        'job_assignment_id',
        'uploaded_by',
        'file_path',
        'original_filename',
        'mime_type',
        'size_bytes',
        'title',
        'document_id',
    ];

    public function jobAssignment(): BelongsTo
    {
        return $this->belongsTo(JobAssignment::class);
    }

    /** The order document this upload was published as (see VendorDeliverables). */
    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
