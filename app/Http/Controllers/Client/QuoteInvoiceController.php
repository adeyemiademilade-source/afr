<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\QuoteInvoice;
use App\Models\ServiceOrder;
use App\Services\PaystackService;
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

        $engagement = DB::transaction(function () use ($invoice, $client) {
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

        $engagement->load('serviceOrders');

        return $this->initializePaystackPayment($request, $engagement, 'engagement');
    }
}
