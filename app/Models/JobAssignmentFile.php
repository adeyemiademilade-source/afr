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
    ];

    public function jobAssignment(): BelongsTo
    {
        return $this->belongsTo(JobAssignment::class);
    }

    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
