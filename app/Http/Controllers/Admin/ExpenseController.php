<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\Vendor;
use App\Support\Accounting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Operating expenses — the money-out the business pays itself, as opposed to
 * vendor payouts (VendorPaymentController) or client refunds (Payment).
 *
 * "Delete" voids: the row is soft-deleted so the books keep a trail, and it
 * simply stops counting toward the totals.
 *
 * Update is routed as PUT but sent from the browser as a multipart POST with
 * _method=put, since a receipt file can't ride a real PUT/PATCH.
 */
class ExpenseController extends Controller
{
    public function index(Request $request): Response
    {
        $accounting = Accounting::fromRequest($request->query('from'), $request->query('to'));
        $category = is_string($request->query('category')) ? $request->query('category') : '';
        $search = is_string($request->query('q')) ? trim($request->query('q')) : '';

        $query = Expense::query()
            ->whereBetween('expense_date', [$accounting->from, $accounting->to])
            ->when(array_key_exists($category, Expense::CATEGORIES), fn ($q) => $q->where('category', $category))
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('description', 'like', "%{$search}%")
                ->orWhere('reference', 'like', "%{$search}%")
                ->orWhere('payee', 'like', "%{$search}%")));

        $expenses = (clone $query)
            ->with(['vendor:id,name', 'recordedBy:id,name'])
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            // Never send receipt_path itself to the browser — only whether one exists.
            ->through(fn (Expense $e) => [
                'id' => $e->id,
                'reference' => $e->reference,
                'category' => $e->category,
                'category_label' => $e->categoryLabel(),
                'description' => $e->description,
                'amount' => $e->amount,
                'expense_date' => $e->expense_date->toDateString(),
                'vendor_id' => $e->vendor_id,
                'vendor' => $e->vendor?->name,
                'payee' => $e->payee,
                'method' => $e->method,
                'transaction_ref' => $e->transaction_ref,
                'note' => $e->note,
                'has_receipt' => (bool) $e->receipt_path,
                'receipt_name' => $e->receipt_original_name,
                'recorded_by' => $e->recordedBy?->name,
            ]);

        return Inertia::render('admin/accounting/Expenses', [
            'expenses' => $expenses,
            'total' => round((float) (clone $query)->sum('amount'), 2),
            'filters' => [
                'from' => $accounting->from->toDateString(),
                'to' => $accounting->to->toDateString(),
                'category' => $category,
                'q' => $search,
            ],
            'categories' => Expense::CATEGORIES,
            'methods' => Expense::METHODS,
            'vendors' => Vendor::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validated($request);

        $expense = Expense::create(array_merge(
            collect($validated)->except('receipt')->all(),
            ['recorded_by' => Auth::id()],
        ));

        if ($request->hasFile('receipt')) {
            $expense->update($this->storeReceipt($request));
        }

        return back()->with('status', 'Expense recorded.');
    }

    public function update(Request $request, Expense $expense): RedirectResponse
    {
        $validated = $this->validated($request);

        $expense->update(collect($validated)->except('receipt')->all());

        if ($request->hasFile('receipt')) {
            $this->deleteReceipt($expense);
            $expense->update($this->storeReceipt($request));
        } elseif ($request->boolean('remove_receipt')) {
            $this->deleteReceipt($expense);
            $expense->update(['receipt_path' => null, 'receipt_original_name' => null, 'receipt_mime_type' => null]);
        }

        return back()->with('status', 'Expense updated.');
    }

    /** Void an expense. Soft delete — the receipt file is kept with the record. */
    public function destroy(Expense $expense): RedirectResponse
    {
        $expense->delete();

        return back()->with('status', "{$expense->reference} voided.");
    }

    public function receipt(Expense $expense)
    {
        abort_unless($expense->receipt_path && Storage::disk('local')->exists($expense->receipt_path), 404);

        return Storage::disk('local')->response(
            $expense->receipt_path,
            $expense->receipt_original_name,
            ['Content-Type' => $expense->receipt_mime_type ?: 'application/octet-stream'],
        );
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        return $request->validate([
            'category' => ['required', Rule::in(array_keys(Expense::CATEGORIES))],
            'description' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'gt:0', 'max:9999999999'],
            // Books are kept as events happen; a future date is almost always a typo.
            'expense_date' => ['required', 'date', 'before_or_equal:today'],
            'vendor_id' => ['nullable', 'integer', 'exists:vendors,id'],
            'payee' => ['nullable', 'string', 'max:255'],
            'method' => ['required', Rule::in(Expense::METHODS)],
            'transaction_ref' => ['nullable', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:2000'],
            'receipt' => ['nullable', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ]);
    }

    /** @return array<string, string|null> */
    private function storeReceipt(Request $request): array
    {
        $file = $request->file('receipt');

        return [
            'receipt_path' => $file->store('expense-receipts', 'local'),
            'receipt_original_name' => $file->getClientOriginalName(),
            'receipt_mime_type' => $file->getMimeType(),
        ];
    }

    private function deleteReceipt(Expense $expense): void
    {
        if ($expense->receipt_path) {
            Storage::disk('local')->delete($expense->receipt_path);
        }
    }
}
