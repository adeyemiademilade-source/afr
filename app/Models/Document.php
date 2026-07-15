<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Document extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'client_id', 'engagement_id', 'type', 'file_path',
        'original_filename', 'mime_type', 'size_bytes', 'status',
        'rejection_reason', 'reviewed_by', 'reviewed_at',
    ];

    protected $casts = [
        'size_bytes' => 'integer',
        'reviewed_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'DOC';
    }

    /**
     * Formats size_bytes as "1.2 MB", matching how the admin UI mock
     * displayed it, without storing a formatted string.
     */
    protected function formattedSize(): Attribute
    {
        return Attribute::make(get: function () {
            $bytes = $this->size_bytes;

            return match (true) {
                $bytes >= 1_048_576 => round($bytes / 1_048_576, 1) . ' MB',
                $bytes >= 1_024 => round($bytes / 1_024, 1) . ' KB',
                default => $bytes . ' B',
            };
        });
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'reviewed_by');
    }
}
