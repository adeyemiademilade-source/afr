<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * An email address collected from the "Get business tips in your
 * inbox" newsletter card (cta-footer.jsx, via the reusable
 * <NewsletterSubscribeForm /> component — see NewsletterSubscription
 * Controller::store()'s doc comment). Purely a mailing-list flag: no
 * client/order relationship, no staff assignment workflow, nothing
 * else references it — the only two actions available are toggling
 * `status` between active/unsubscribed and exporting the list.
 */
class NewsletterSubscriber extends Model
{
    public const STATUS_ACTIVE = 'active';
    public const STATUS_UNSUBSCRIBED = 'unsubscribed';

    public const STATUSES = [
        self::STATUS_ACTIVE,
        self::STATUS_UNSUBSCRIBED,
    ];

    protected $fillable = [
        'email',
        'status',
        'source',
        'unsubscribed_at',
    ];

    protected $casts = [
        'unsubscribed_at' => 'datetime',
    ];

    public function scopeStatus(Builder $query, string $status): Builder
    {
        return $query->where('status', $status);
    }
}
