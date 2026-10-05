<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Client extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'user_id', 'advisor_id', 'name', 'email', 'phone',
        'location', 'kyc_status', 'lifetime_value', 'chat_closed_at',
    ];

    protected $casts = [
        'lifetime_value' => 'decimal:2',
        'chat_closed_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'CLT';
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function engagements(): HasMany
    {
        return $this->hasMany(Engagement::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function complianceObligations(): HasMany
    {
        return $this->hasMany(ComplianceObligation::class);
    }

    /**
     * All orders logged against this client, across every service type —
     * replaces the three separate brandingOrders()/virtualAddressOrders()/
     * digitalMarketingOrders() relations that pointed at now-dropped
     * tables (see the service-order unification design doc).
     */
    public function serviceOrders(): HasMany
    {
        return $this->hasMany(ServiceOrder::class);
    }

    public function advisor(): BelongsTo 
    { 
        return $this->belongsTo(Advisor::class); 
    }

    /**
     * Custom-quote requests this client has submitted from the Services
     * marketplace on /packages — see QuoteRequest's doc comment.
     */
    public function quoteRequests(): HasMany
    {
        return $this->hasMany(QuoteRequest::class);
    }

    public function messages(): HasMany 
    { 
        return $this->hasMany(Message::class); 
    }

    
}