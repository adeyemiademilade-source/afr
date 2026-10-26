<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Document extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'client_id', 'documentable_type', 'documentable_id', 'type', 'description', 'file_path',
        'original_filename', 'mime_type', 'size_bytes', 'status',
        'rejection_reason', 'reviewed_by', 'reviewed_at', 'uploaded_by',
        'uploaded_by_user_id',
    ];

    protected $casts = [
        'size_bytes' => 'integer',
        'reviewed_at' => 'datetime',
    ];

    protected $appends = ['source'];

    protected static function referencePrefix(): string
    {
        return 'DOC';
    }

    /**
     * Whitelist of what a document can be attached to — same pattern as
     * Payment::PAYABLE_TYPES and JobAssignmentController::ASSIGNABLE_TYPES.
     * Never resolve documentable_type from raw request input — only
     * through this map.
     */
    public const DOCUMENTABLE_TYPES = [
        'engagement' => Engagement::class,
        'service-order' => ServiceOrder::class,
    ];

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

    /**
     * Replaces the earlier frontend heuristic ("type doesn't match a
     * known client checklist slug = probably staff") with a real fact:
     * a staff upload through the admin document module sets uploaded_by
     * (the advisor record) and/or uploaded_by_user_id (the staff user).
     * Both are checked because an admin with no advisor record can only
     * ever set the second one — checking uploaded_by alone read their
     * uploads as client uploads.
     */
    protected function source(): Attribute
    {
        return Attribute::make(
            get: fn () => ($this->uploaded_by || $this->uploaded_by_user_id) ? 'staff' : 'client',
        );
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /**
     * Replaces the old engagement()-only BelongsTo — a document can now
     * belong to an Engagement or a standalone ServiceOrder.
     */
    public function documentable(): MorphTo
    {
        return $this->morphTo();
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'reviewed_by');
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'uploaded_by');
    }

    public function uploadedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_user_id');
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['status'] ?? null) === 'pending' ? 'Awaiting review' : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('status', 'pending');
    }
}
