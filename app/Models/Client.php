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
    use \App\Models\Concerns\FlagsAttention;

    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'user_id', 'advisor_id', 'name', 'email', 'phone',
        'location', 'kyc_status', 'lifetime_value', 'chat_closed_at',
        'onboarded_by_user_id', 'onboarded_at', 'welcome_sent_at',
    ];

    protected $casts = [
        'lifetime_value' => 'decimal:2',
        'chat_closed_at' => 'datetime',
        'onboarded_at' => 'datetime',
        'welcome_sent_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'CLT';
    }

    /**
     * Give a freshly created User their CRM client record.
     *
     * clients.email is unique and clients.user_id is nullable, so a client
     * row can already exist for this address without a live account: one an
     * advisor created before the person signed up, one orphaned when an
     * admin deleted the user (user_id is nulled on delete), or a
     * soft-deleted one (the unique index still covers those). Creating a
     * second row 500s with clients_email_unique, so claim the existing row
     * instead — it keeps its history, orders and advisor.
     *
     * @throws \Illuminate\Validation\ValidationException when the address
     *         belongs to a client already linked to a different account
     */
    public static function linkOrCreateForUser(User $user): self
    {
        $existing = static::withTrashed()
            ->whereRaw('lower(email) = ?', [mb_strtolower($user->email)])
            ->lockForUpdate()
            ->first();

        if ($existing === null) {
            return static::create([
                'user_id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
            ]);
        }

        if ($existing->user_id !== null && (int) $existing->user_id !== (int) $user->id
            && User::query()->whereKey($existing->user_id)->exists()) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'email' => 'This email address is already in use.',
            ]);
        }

        if ($existing->trashed()) {
            $existing->restore();
        }

        $existing->user_id = $user->id;
        if (blank($existing->phone) && filled($user->phone)) {
            $existing->phone = $user->phone;
        }
        $existing->save();

        return $existing;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** The admin/staff member who onboarded this client by hand, if any. */
    public function onboardedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'onboarded_by_user_id');
    }

    /**
     * Recompute the denormalised lifetime_value from the payments table —
     * the client's net spend, i.e. successful payments without the VAT and
     * gateway fee collected on top (same basis as Payment::netRevenue()).
     * Called from PaymentObserver whenever a payment is received or
     * refunded, so the figure on the admin client page can't drift.
     */
    public function refreshLifetimeValue(): void
    {
        $total = (float) Payment::query()
            ->where('client_id', $this->id)
            ->where('status', 'success')
            ->selectRaw('COALESCE(SUM(COALESCE(subtotal, amount)), 0) as total')
            ->value('total');

        $this->forceFill(['lifetime_value' => round($total, 2)])->saveQuietly();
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

    

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['kyc_status'] ?? null) === 'submitted' ? 'KYC awaiting review' : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('kyc_status', 'submitted');
    }
}