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
    ];

    protected $casts = [
        'lifetime_value' => 'decimal:2',
        'chat_closed_at' => 'datetime',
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