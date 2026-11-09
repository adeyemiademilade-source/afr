<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use App\Notifications\QuoteInvoiceIssuedNotification;
use App\Notifications\QuoteInvoicePaidNotification;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

/**
 * The priced invoice staff raise against a QuoteRequest. Emailed to the
 * sender as a link (/invoices/{token}); the sender logs in or creates an
 * account from that page, pays through Paystack, and lands on My Orders.
 * See the migration's doc comment for the data shape and
 * Client\QuoteInvoiceController::pay() for how it turns into real orders.
 */
class QuoteInvoice extends Model
{
    use HasReference;

    public const STATUS_SENT = 'sent';
    public const STATUS_PAID = 'paid';
    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'reference', 'token', 'quote_request_id', 'client_id', 'engagement_id', 'created_by',
        'name', 'email', 'lines', 'total', 'notes', 'expires_at',
        'status', 'sent_at', 'paid_at', 'cancelled_at',
    ];

    protected $casts = [
        'lines' => 'array',
        'total' => 'decimal:2',
        'expires_at' => 'date',
        'sent_at' => 'datetime',
        'paid_at' => 'datetime',
        'cancelled_at' => 'datetime',
    ];

    /** The token is a bearer secret — never serialised; staff get `url` instead. */
    protected $hidden = ['token'];

    protected $appends = ['display_status', 'url'];

    protected static function referencePrefix(): string
    {
        return 'QIV';
    }

    protected static function booted(): void
    {
        static::creating(function (QuoteInvoice $invoice) {
            if (empty($invoice->token)) {
                $invoice->token = Str::random(48);
            }
        });
    }

    public function quoteRequest(): BelongsTo
    {
        return $this->belongsTo(QuoteRequest::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** Public link the sender is emailed. */
    public function getUrlAttribute(): string
    {
        return route('quote-invoices.show', ['token' => $this->token]);
    }

    /** Open invoice past its "valid until" date. The whole of that day still counts. */
    public function isExpired(): bool
    {
        return $this->status === self::STATUS_SENT
            && $this->expires_at !== null
            && $this->expires_at->copy()->endOfDay()->isPast();
    }

    public function isPayable(): bool
    {
        return $this->status === self::STATUS_SENT && ! $this->isExpired();
    }

    /** sent | paid | cancelled | expired — what staff and the sender are shown. */
    public function getDisplayStatusAttribute(): string
    {
        return $this->isExpired() ? 'expired' : (string) $this->status;
    }

    /**
     * Who may pay it: the client account that sent the request, or whoever
     * signs in with the email the invoice was issued to. Anyone else holding
     * the link sees the invoice but is told to use the right account — an
     * order must not silently land on a stranger's account.
     */
    public function canBePaidBy(User $user): bool
    {
        if ($this->client_id !== null && $user->client && (int) $user->client->id === (int) $this->client_id) {
            return true;
        }

        return strcasecmp(trim($user->email), trim($this->email)) === 0;
    }

    /**
     * Email the invoice to the sender. An existing account gets the
     * notification in its bell as well; a guest gets the email only.
     */
    public function send(): void
    {
        $notification = new QuoteInvoiceIssuedNotification($this);
        $user = User::whereRaw('lower(email) = ?', [mb_strtolower($this->email)])->first();

        if ($user) {
            $user->notify($notification);
        } else {
            Notification::route('mail', [$this->email => $this->name])->notify($notification);
        }

        $this->forceFill(['sent_at' => now()])->save();
    }

    /**
     * Called from Payment::markSuccessful() once the engagement this invoice
     * created has been paid — whichever door the payment came through
     * (Paystack callback, webhook, or staff confirming a bank transfer).
     * Idempotent. Marks the originating quote request converted and tells
     * staff.
     */
    public function markPaid(): void
    {
        $justPaid = DB::transaction(function () {
            $fresh = static::query()->lockForUpdate()->find($this->id);

            if (! $fresh || $fresh->status === self::STATUS_PAID) {
                return false;
            }

            // Money arrived, so it counts even if staff cancelled the
            // invoice while the sender was already at the checkout page.
            $fresh->update([
                'status' => self::STATUS_PAID,
                'paid_at' => now(),
                'cancelled_at' => null,
            ]);

            $fresh->quoteRequest?->update(['status' => QuoteRequest::STATUS_CONVERTED]);

            return true;
        });

        $this->refresh();

        if ($justPaid) {
            $reviewers = User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();
            Notification::send($reviewers, new QuoteInvoicePaidNotification($this));
        }
    }
}
