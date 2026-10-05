<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One message in a comment thread on a service order's document or
 * intake answer — see the create_order_comments_table migration.
 */
class OrderComment extends Model
{
    public const TARGET_DOCUMENT = 'document';

    public const TARGET_ANSWER = 'answer';

    public const TARGET_TYPES = [self::TARGET_DOCUMENT, self::TARGET_ANSWER];

    protected $fillable = ['service_order_id', 'engagement_id', 'user_id', 'target_type', 'target_key', 'body'];

    public function serviceOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class);
    }

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    /**
     * The order this thread lives on — a standalone service order or a
     * package order (Engagement). Needs neither relation pre-loaded.
     */
    public function subject(): ServiceOrder|Engagement|null
    {
        return $this->service_order_id ? $this->serviceOrder : $this->engagement;
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
