<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class HostingSubscription extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    /**
     * The Service slug that auto-creates a HostingSubscription on
     * purchase — see Client\ServiceOrderController::store(). If a
     * second hosting SKU is ever added (e.g. split Basic/Standard/
     * Business into their own Service rows instead of one service with
     * a hosting_plan intake question), add its slug here too and switch
     * the store()-side check from === to in_array().
     */
    public const SERVICE_SLUG = 'standard-web-hosting';

    public const STATUSES = ['pending', 'active', 'suspended', 'expired', 'cancelled'];

    protected $fillable = [
        'reference', 'client_id', 'service_order_id', 'advisor_id',
        'hosting_plan', 'domain', 'server', 'status',
        'starts_at', 'renews_at', 'auto_renew', 'notes',
    ];

    protected $casts = [
        'starts_at' => 'date',
        'renews_at' => 'date',
        'auto_renew' => 'boolean',
    ];

    protected static function referencePrefix(): string
    {
        return 'HST';
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function serviceOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class);
    }

    public function advisor(): BelongsTo
    {
        return $this->belongsTo(Advisor::class);
    }
}
