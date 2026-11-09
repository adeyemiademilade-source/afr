<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\QuoteInvoice;
use App\Models\QuoteRequest;
use App\Models\Service;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Staff raise an invoice against a quote request: price each requested
 * service (and add any others), and the sender is emailed a link where they
 * log in or create an account, pay, and land on My Orders — see
 * QuoteInvoiceController (public page) and Client\QuoteInvoiceController
 * (the pay step).
 *
 * Nothing becomes an order here. The invoice is only an offer; orders are
 * created when the sender starts paying, so an unpaid invoice leaves no
 * orders behind. Open to everyone the `module:quote-requests` middleware
 * lets in (admin and staff).
 */
class QuoteInvoiceController extends Controller
{
    public function store(Request $request, QuoteRequest $quoteRequest): RedirectResponse
    {
        $validated = $request->validate([
            'lines' => ['required', 'array', 'min:1', 'max:25'],
            'lines.*.service_id' => ['required', 'integer', 'distinct', 'exists:services,id'],
            'lines.*.amount' => ['required', 'numeric', 'min:1', 'max:999999999'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'expires_at' => ['nullable', 'date', 'after_or_equal:today'],
        ], [
            'lines.required' => 'Add at least one service to the invoice.',
            'lines.*.service_id.distinct' => 'Each service can only appear once on an invoice.',
            'lines.*.amount.required' => 'Enter an amount for every service.',
            'lines.*.amount.min' => 'Each amount must be at least ₦1.',
        ]);

        // One live link per request: two open invoices for the same quote
        // would leave the sender unsure which one to pay.
        $open = $quoteRequest->invoices()->where('status', QuoteInvoice::STATUS_SENT)->first();

        if ($open) {
            return back()->withErrors([
                'invoice' => "Invoice {$open->reference} is still open for this request. Cancel it before raising another.",
            ]);
        }

        $services = Service::query()
            ->whereIn('id', collect($validated['lines'])->pluck('service_id'))
            ->get(['id', 'name'])
            ->keyBy('id');

        // What the sender already answered on the quote form, per service —
        // carried onto the real orders later so nobody asks them twice.
        $answers = collect($quoteRequest->services ?? [])->keyBy('service_id');

        $lines = collect($validated['lines'])->map(fn (array $row) => [
            'service_id' => (int) $row['service_id'],
            'name' => $services[$row['service_id']]->name,
            'amount' => round((float) $row['amount'], 2),
            'answers' => $answers->get($row['service_id'])['answers'] ?? [],
        ])->values()->all();

        $clientId = $quoteRequest->client_id
            ?? User::whereRaw('lower(email) = ?', [mb_strtolower($quoteRequest->email)])->first()?->client?->id;

        $invoice = DB::transaction(function () use ($request, $quoteRequest, $validated, $lines, $clientId) {
            $invoice = QuoteInvoice::create([
                'quote_request_id' => $quoteRequest->id,
                'client_id' => $clientId,
                'created_by' => $request->user()->id,
                'name' => $quoteRequest->name,
                'email' => $quoteRequest->email,
                'lines' => $lines,
                'total' => round(collect($lines)->sum('amount'), 2),
                'notes' => $validated['notes'] ?? null,
                'expires_at' => $validated['expires_at'] ?? null,
                'status' => QuoteInvoice::STATUS_SENT,
            ]);

            // Someone is now dealing with it.
            $quoteRequest->update([
                'status' => $quoteRequest->status === QuoteRequest::STATUS_PENDING
                    ? QuoteRequest::STATUS_CONTACTED
                    : $quoteRequest->status,
                'handled_by' => $request->user()->id,
            ]);

            return $invoice;
        });

        $invoice->send();

        return back()->with('success', "Invoice {$invoice->reference} sent to {$invoice->email}.");
    }

    public function resend(QuoteInvoice $quoteInvoice): RedirectResponse
    {
        if (! $quoteInvoice->isPayable()) {
            return back()->withErrors(['invoice' => 'Only an open invoice can be resent.']);
        }

        $quoteInvoice->send();

        return back()->with('success', "Invoice {$quoteInvoice->reference} resent to {$quoteInvoice->email}.");
    }

    public function cancel(QuoteInvoice $quoteInvoice): RedirectResponse
    {
        if ($quoteInvoice->status === QuoteInvoice::STATUS_PAID) {
            return back()->withErrors(['invoice' => 'This invoice has already been paid — refund the payment instead.']);
        }

        if ($quoteInvoice->status === QuoteInvoice::STATUS_CANCELLED) {
            return back();
        }

        DB::transaction(function () use ($quoteInvoice) {
            $quoteInvoice->update([
                'status' => QuoteInvoice::STATUS_CANCELLED,
                'cancelled_at' => now(),
            ]);

            // If the sender had already started checkout, the orders made for
            // it are unpaid and must stop being payable from My Orders too.
            $quoteInvoice->engagement?->serviceOrders()
                ->where('paid', false)
                ->get()
                ->each(fn ($order) => $order->update(['status' => 'cancelled']));
        });

        return back()->with('success', "Invoice {$quoteInvoice->reference} cancelled.");
    }
}
