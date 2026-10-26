<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * An operating expense paid by the business itself (not a client payment,
 * and not a payout to a vendor against a job invoice — those live in
 * `payments` and `vendor_payments`). See App\Support\Accounting for how all
 * three are combined into the books.
 */
class Expense extends Model
{
    use HasReference, SoftDeletes;

    public const CATEGORIES = [
        'salaries' => 'Salaries & wages',
        'rent' => 'Rent & utilities',
        'software' => 'Software & subscriptions',
        'marketing' => 'Marketing & advertising',
        'fees' => 'Government & filing fees',
        'professional' => 'Professional services',
        'travel' => 'Travel & transport',
        'equipment' => 'Equipment & supplies',
        'bank' => 'Bank & payment charges',
        'tax' => 'Taxes',
        'other' => 'Other',
    ];

    public const METHODS = ['bank_transfer', 'cash', 'cheque', 'card', 'mobile_money', 'other'];

    protected $fillable = [
        'reference', 'category', 'description', 'amount', 'expense_date',
        'vendor_id', 'payee', 'method', 'transaction_ref', 'note',
        'receipt_path', 'receipt_original_name', 'receipt_mime_type', 'recorded_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'expense_date' => 'date',
    ];

    protected static function referencePrefix(): string
    {
        return 'EXP';
    }

    /**
     * HasReference counts from max(id) of the live rows, which would reuse
     * the reference of a voided (soft-deleted) latest expense and hit the
     * unique index — so count the trashed ones too.
     */
    protected function generateReference(): string
    {
        $next = (int) (static::withTrashed()->max('id') ?? 0) + 1;

        return sprintf('%s-%03d', static::referencePrefix(), $next);
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function categoryLabel(): string
    {
        return self::CATEGORIES[$this->category] ?? ucfirst($this->category);
    }
}
