<?php

namespace App\Http\Controllers;

use App\Models\QuoteInvoice;
use App\Models\User;
use App\Support\OrderPaymentState;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The public page behind the link in the invoice email (/invoices/{token}).
 * Anyone holding the link can read the invoice; what they can DO depends on
 * who they are, resolved here as `viewer.state`:
 *
 *   guest          not signed in — the page shows an inline log in / create
 *                  account panel (same X-Inline-Auth mechanism as the cart),
 *                  with the invoice's email pre-filled, and returns here
 *   not_client     signed in as admin/staff/advisor/vendor — can't pay
 *   unverified     signed in, email not verified yet (the pay route is behind
 *                  'verified', like the rest of the portal)
 *   wrong_account  signed in, but not as the person the invoice was issued to
 *   ready          may pay now
 *
 * Paying itself is Client\QuoteInvoiceController::pay().
 */
class QuoteInvoiceController extends Controller
{
    public function show(Request $request, string $token): Response
    {
        $invoice = QuoteInvoice::where('token', $token)->firstOrFail();
        $user = $request->user();

        $state = match (true) {
            $user === null => 'guest',
            $user->role !== 'client' => 'not_client',
            ! $user->hasVerifiedEmail() => 'unverified',
            ! $invoice->canBePaidBy($user) => 'wrong_account',
            default => 'ready',
        };

        return Inertia::render('quote-invoice', [
            'invoice' => [
                'reference' => $invoice->reference,
                'name' => $invoice->name,
                'email' => $invoice->email,
                'lines' => collect($invoice->lines)->map(fn (array $line) => [
                    'name' => $line['name'],
                    'amount' => (float) $line['amount'],
                ])->all(),
                'total' => (float) $invoice->total,
                'notes' => $invoice->notes,
                'expires_at' => $invoice->expires_at?->toDateString(),
                'issued_at' => ($invoice->sent_at ?? $invoice->created_at)?->toDateString(),
                'status' => $invoice->display_status,
            ],
            'token' => $invoice->token,
            'viewer' => [
                'state' => $state,
                // Signing up with this address is the point of the invoice;
                // if it already has an account the page opens on "log in".
                'has_account' => User::whereRaw('lower(email) = ?', [mb_strtolower($invoice->email)])->exists(),
            ],
            // Company account for the "pay by bank transfer" option; null hides it.
            'bank' => OrderPaymentState::bankDetails(),
            'ordersUrl' => route('portal.services.index'),
        ]);
    }
}
