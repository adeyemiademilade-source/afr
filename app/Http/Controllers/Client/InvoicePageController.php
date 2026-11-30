<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Payment;
use App\Services\PaystackService;
use App\Support\InvoicePayments;
use App\Support\OrderPaymentState;
use App\Support\PaymentProof;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/**
 * The page behind "View invoice & pay" in the invoice email an admin sends
 * (/portal/invoices/INV-…): the itemised invoice — bundles listing every
 * service with its price — and, for whatever is still unpaid, the ways to
 * pay: online by card (Paystack) or by bank transfer with proof of payment.
 *
 * Works for a first payment and for a balance (e.g. after the admin added a
 * service to an already-paid bundle). Each unit on the invoice — a standalone
 * order or a whole bundle — is paid on its own; see InvoicePayments.
 */
class InvoicePageController extends Controller
{
    use InitializesPaystackPayment;

    public function __construct(protected PaystackService $paystack) {}

    public function show(Request $request, string $reference): Response
    {
        $client = $this->client($request);
        $found = InvoicePayments::lookup($client, $reference);

        abort_if($found['payables']->isEmpty(), 404);

        $units = $found['payables']->map(fn ($p) => InvoicePayments::describe($p))->values();
        $billed = $units->filter(fn ($u) => $u['billing'] !== null);

        return Inertia::render('client/invoices/show', [
            'invoice' => [
                'reference' => $reference,
                'client_name' => $client->name,
                'issued_at' => $found['issued_at'],
                'units' => $units->all(),
                'totals' => [
                    'total' => round($billed->sum(fn ($u) => $u['billing']['total']), 2),
                    'paid' => round($billed->sum(fn ($u) => $u['billing']['paid']), 2),
                    'balance' => round($billed->sum(fn ($u) => $u['billing']['balance']), 2),
                ],
            ],
            'bank' => OrderPaymentState::bankDetails(),
            'ordersUrl' => route('portal.services.index'),
        ]);
    }

    /** Pay a unit's balance by card: hands off to Paystack's hosted checkout. */
    public function payOnline(Request $request, string $reference): RedirectResponse|HttpResponse
    {
        $client = $this->client($request);
        $validated = $request->validate([
            'unit_type' => ['required', 'in:engagement,service-order'],
            'unit_id' => ['required', 'integer'],
        ]);

        $payable = InvoicePayments::find(InvoicePayments::lookup($client, $reference)['payables'], $validated['unit_type'], (int) $validated['unit_id']);
        abort_unless($payable, 404);

        $unit = InvoicePayments::describe($payable);

        if (! $unit['can_pay']) {
            return back()->withErrors(['payment' => InvoicePayments::refusal($unit) ?? 'This can not be paid right now.']);
        }

        // The balance (price + VAT [+ passed-on card fee]) rather than the
        // payable's full price; the trait applies PaymentCharges::forCard() to
        // it and, once Paystack confirms, markSuccessful() settles the unit.
        return $this->initializePaystackPayment(
            $request,
            $payable,
            $unit['type'],
            $unit['pay_subtotal'],
            ['return_to' => "/portal/invoices/{$reference}", 'invoice_reference' => $reference],
            $unit['payment_type'],
        );
    }

    /** Pay a unit's balance by bank transfer: records a pending payment with the proof, for staff to confirm. */
    public function payTransfer(Request $request, string $reference): RedirectResponse
    {
        $client = $this->client($request);
        $validated = $request->validate([
            'unit_type' => ['required', 'in:engagement,service-order'],
            'unit_id' => ['required', 'integer'],
            'transaction_ref' => ['required', 'string', 'max:255'],
            'proof' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ], [
            'proof.required' => 'Please attach your proof of payment — a receipt or a screenshot of the transfer.',
            'proof.mimes' => 'Proof of payment must be a PDF, JPG or PNG file.',
            'proof.max' => 'Proof of payment must be 10 MB or smaller.',
            'proof.uploaded' => 'The proof of payment could not be uploaded. Please try a smaller file.',
        ]);

        if (OrderPaymentState::bankDetails() === null) {
            return back()->withErrors(['payment' => 'Bank transfer is not available right now — please pay by card.']);
        }

        $payable = InvoicePayments::find(InvoicePayments::lookup($client, $reference)['payables'], $validated['unit_type'], (int) $validated['unit_id']);
        abort_unless($payable, 404);

        DB::transaction(function () use ($payable, $validated, $reference, $client, $request) {
            // Lock so a double-click can't submit the same transfer twice.
            $locked = $payable::query()->lockForUpdate()->findOrFail($payable->id);
            $unit = InvoicePayments::describe($locked);

            // 'processing' (an unfinished card attempt) is fine: the client chose to transfer instead.
            if (! $unit['can_pay']) {
                throw ValidationException::withMessages(['payment' => InvoicePayments::refusal($unit) ?? 'This can not be paid right now.']);
            }

            $payment = Payment::create([
                'client_id' => $client->id,
                'payable_type' => get_class($locked),
                'payable_id' => $locked->id,
                ...Payment::chargeColumns($unit['charges']['transfer']),
                'type' => $unit['payment_type'],
                'provider' => 'bank_transfer',
                'status' => 'pending',
                'meta' => [
                    'submitted_transaction_ref' => $validated['transaction_ref'],
                    'return_to' => "/portal/invoices/{$reference}",
                    'invoice_reference' => $reference,
                ],
                'transaction_ref' => 'MANUAL_'.strtoupper(uniqid()),
            ]);

            PaymentProof::store($payment, $request->file('proof'));
        });

        return back()->with('status', "Payment submitted — we'll confirm it shortly and email your receipt.");
    }

    private function client(Request $request): Client
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        return $client;
    }
}
