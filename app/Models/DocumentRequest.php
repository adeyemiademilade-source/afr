<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * An advisor's ask for one more document from the client. Open until the
 * client uploads against it (Client\DocumentController::store marks it
 * fulfilled) or the advisor cancels it.
 */
class DocumentRequest extends Model
{
    public const STATUS_OPEN = 'open';
    public const STATUS_FULFILLED = 'fulfilled';
    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'client_id', 'documentable_type', 'documentable_id', 'label', 'note',
        'status', 'requested_by_user_id', 'fulfilled_document_id', 'fulfilled_at',
    ];

    protected $casts = [
        'fulfilled_at' => 'datetime',
    ];

    public function scopeOpen(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_OPEN);
    }

    public function documentable(): MorphTo
    {
        return $this->morphTo();
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by_user_id');
    }

    /** 'engagement' | 'service-order' — the alias the client upload form sends. */
    public function documentableAlias(): ?string
    {
        return array_search($this->documentable_type, Document::DOCUMENTABLE_TYPES, true) ?: null;
    }
}
