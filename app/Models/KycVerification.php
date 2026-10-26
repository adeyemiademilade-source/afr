<?php

namespace App\Models;

use App\Support\Kyc;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KycVerification extends Model
{
    public const STATUS_VERIFIED = 'verified';
    public const STATUS_NOT_FOUND = 'not_found';
    public const STATUS_FAILED = 'failed';
    public const STATUS_MANUAL_VALID = 'manual_valid';
    public const STATUS_MANUAL_INVALID = 'manual_invalid';

    public const PROVIDER_INTERSWITCH = 'interswitch';
    public const PROVIDER_JTB_PORTAL = 'jtb_portal';

    protected $fillable = [
        'type', 'identifier_masked', 'identifier_hash', 'status', 'provider',
        'user_id', 'client_id', 'submitted', 'result', 'raw_response', 'matches', 'message',
        'http_status', 'cost', 'reused', 'consent_confirmed_at', 'notes',
    ];

    protected $casts = [
        // Personal data from the provider and from the operator: encrypted at rest.
        'submitted' => 'encrypted:array',
        'result' => 'encrypted:array',
        'raw_response' => 'encrypted:array',
        'matches' => 'array',
        'cost' => 'decimal:2',
        'reused' => 'boolean',
        'consent_confirmed_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /** True when the check came back positive (API verified, or staff saw it valid on the portal). */
    public function isPositive(): bool
    {
        return in_array($this->status, [self::STATUS_VERIFIED, self::STATUS_MANUAL_VALID], true);
    }

    public static function label(string $type): string
    {
        return Kyc::LABELS[$type] ?? strtoupper($type);
    }
}
