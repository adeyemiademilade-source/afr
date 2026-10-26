<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One message in the internal discussion on a case or standalone order.
 * Written only through App\Support\CaseDiscussion::post(); read through its
 * for*() methods, which apply who-may-see-what.
 */
class CaseDiscussionMessage extends Model
{
    protected $fillable = [
        'engagement_id', 'service_order_id',
        'user_id', 'author_name', 'author_role',
        'body',
    ];

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    public function serviceOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
