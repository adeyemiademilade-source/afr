<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\QuoteInvoice;
use App\Models\ServiceOrder;
use App\Services\PaystackService;
use App\Support\OrderPaymentState;
use App\Support\PaymentCharges;
use App\Support\PaymentProof;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/**
 * The pay step of a quote invoice, reached from the public invoice page
 * (QuoteInvoiceController) once the sender is logged in and verified.
 *
 * The first time they pay, the invoice becomes real: one Engagement
 * (source 'quote') with one ServiceOrder per invoice line at the invoiced
 * amount, then the usual single Paystack transaction for the lot — the same
 * shape CartController::checkout() uses. Coming back to pay again (an
 * abandoned or failed checkout) reuses that engagement rather than making
 * another. When the payment lands, Payment::markSuccessful() marks the
 * orders paid and settles this invoice; PaystackPaymentController then
 * sends the client to My Orders.
 */
class QuoteInvoiceController extends Controller
{
    use InitializesPaystackPayment;

    public function __construct(protected PaystackService $paystack) {}

    public function pay(Request $request, string $token): RedirectResponse|HttpResponse
    {
        $prepared = $this->prepare($request, $token);

        if ($prepared instanceof RedirectResponse) {
            return $prepared;
        }

        [$invoice, $client] = $prepared;

        $engagement = $this->engagementFor($invoice, $client);
        $engagement->load('serviceOrders');

        return $this->initializePaystackPayment($request, $engagement, 'engagement');
    }

    /**
     * The other way to pay the invoice: a bank transfer. Makes the same
     * engagement as pay() would, then records a pending payment with the
     * client's proof for staff to confirm (like Client\PaymentController::store,
     * which can't be used here because the engagement doesn't exist until now).
     * Once confirmed, Payment::markSuccessful() settles the invoice and the
     * order appears under My Orders.
     */
    public function transfer(Request $request, string $token): RedirectResponse
    {
        $prepared = $this->prepare($request, $token);

        if ($prepared instanceof RedirectResponse) {
            return $prepared;
        }

        [$invoice, $client] = $prepared;
        $invoicePage = route('quote-invoices.show', ['token' => $invoice->token]);

        $validated = $request->validate([
            'transaction_ref' => ['required', 'string', 'max:255'],
            'proof' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ], [
            'proof.required' => 'Please attach your proof of payment — a receipt or a screenshot of the transfer.',
            'proof.mimes' => 'Proof of payment must be a PDF, JPG or PNG file.',
            'proof.max' => 'Proof of payment must be 10 MB or smaller.',
            'proof.uploaded' => 'The proof of payment could not be uploaded. Please try a smaller file.',
        ]);

        if (OrderPaymentState::bankDetails() === null) {
            return redirect($invoicePage)->withErrors(['payment' => 'Bank transfer is not available right now — please pay by card.']);
        }

        $engagement = $this->engagementFor($invoice, $client);
        $engagement->load('serviceOrders');

        if ($reason = OrderPaymentState::blockReason($engagement)) {
            return redirect($invoicePage)->withErrors(['payment' => $reason]);
        }

        if ($engagement->payments()->whereIn('status', ['pending', 'success'])->exists()) {
            return redirect($invoicePage)->withErrors(['payment' => 'A payment for this invoice is already pending review.']);
        }

        DB::transaction(function () use ($engagement, $client, $validated, $request) {
            $payment = Payment::create([
                'client_id' => $client->id,
                'payable_type' => Engagement::class,
                'payable_id' => $engagement->id,
                ...Payment::chargeColumns(PaymentCharges::forTransfer((float) $engagement->amount)),
                'type' => 'full',
                'provider' => 'bank_transfer',
                'status' => 'pending',
                'meta' => ['submitted_transaction_ref' => $validated['transaction_ref']],
                'transaction_ref' => 'MANUAL_'.strtoupper(uniqid()),
            ]);

            PaymentProof::store($payment, $request->file('proof'));
        });

        return redirect()->route('portal.services.index')
            ->with('status', "Payment submitted — we'll confirm it shortly. Your order appears here once it is confirmed.");
    }

    /**
     * The checks both ways of paying share. Returns [invoice, client], or a
     * redirect back to the invoice page / My Orders explaining why not.
     *
     * @return array{0: QuoteInvoice, 1: Client}|RedirectResponse
     */
    private function prepare(Request $request, string $token): array|RedirectResponse
    {
        $user = $request->user();
        $client = $user->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $invoice = QuoteInvoice::where('token', $token)->firstOrFail();
        $invoicePage = route('quote-invoices.show', ['token' => $invoice->token]);

        if (! $invoice->canBePaidBy($user)) {
            return redirect($invoicePage)->withErrors([
                'payment' => "This invoice was issued to {$invoice->email}. Please sign in with that account to pay it.",
            ]);
        }

        if ($invoice->status === QuoteInvoice::STATUS_PAID) {
            return redirect()->route('portal.services.index')->with('status', 'This invoice has already been paid.');
        }

        if (! $invoice->isPayable()) {
            return redirect($invoicePage)->withErrors([
                'payment' => 'This invoice is no longer open for payment. Please contact us for an updated one.',
            ]);
        }

        return [$invoice, $client];
    }

    /** The invoice's engagement — created on first use, reused on every retry or switch of payment method. */
    private function engagementFor(QuoteInvoice $invoice, Client $client): Engagement
    {
        return DB::transaction(function () use ($invoice, $client) {
            // Serialise this client's checkouts: a double-click or a second
            // tab waits here, then finds the order the first one made.
            Client::query()->whereKey($client->id)->lockForUpdate()->first();

            $locked = QuoteInvoice::query()->lockForUpdate()->findOrFail($invoice->id);

            $existing = $locked->engagement_id ? Engagement::find($locked->engagement_id) : null;

            if ($existing && (int) $existing->client_id === (int) $client->id) {
                return $existing;
            }

            $engagement = Engagement::create([
                'client_id' => $client->id,
                'package_id' => null,
                'source' => 'quote',
                'sla_status' => 'on_track',
            ]);

            foreach ($locked->lines as $line) {
                $details = [
                    'documents_required' => 0,
                    'quote_invoice' => $locked->reference,
                ];

                // What they already told us on the quote form.
                if (! empty($line['answers'])) {
                    $details['answers'] = $line['answers'];
                }

                ServiceOrder::create([
                    'client_id' => $client->id,
                    'engagement_id' => $engagement->id,
                    'service_id' => $line['service_id'],
                    'status' => 'pending_payment',
                    'amount' => $line['amount'],
                    'paid' => false,
                    'details' => $details,
                ]);
            }

            $locked->update(['engagement_id' => $engagement->id, 'client_id' => $client->id]);

            return $engagement;
        });
    }
}
