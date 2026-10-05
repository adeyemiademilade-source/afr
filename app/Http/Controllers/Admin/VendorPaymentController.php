<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\JobAssignment;
use App\Models\VendorPayment;
use App\Notifications\VendorPaymentConfirmedNotification;
use App\Notifications\VendorPaymentRecordedNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Paying a vendor for an invoice they submitted.
 *
 * Admin side (role:admin,staff) — store() records a payment against an
 * APPROVED invoice and optionally attaches a payment certificate/receipt;
 * destroy() removes one recorded in error.
 *
 * Vendor side (role:vendor) — confirm() / dispute() let the vendor
 * acknowledge from their own job detail page that the money actually
 * landed, which is what closes the loop for admin.
 *
 * receipt() serves both sides: an admin/staff user, or the vendor the
 * payment belongs to, and nobody else.
 *
 * Routes (routes/admin.php, inside the existing admin group):
 *   POST   job-assignments/{jobAssignment}/payments      role:admin,staff
 *   DELETE vendor-payments/{vendorPayment}               role:admin,staff
 *   GET    vendor-payments/{vendorPayment}/receipt       (shared, see above)
 *   PATCH  vendor-payments/{vendorPayment}/confirm       role:vendor
 *   PATCH  vendor-payments/{vendorPayment}/dispute       role:vendor
 */
class VendorPaymentController extends Controller
{
    /**
     * Record a payment to the vendor against this invoice.
     *
     * Only an APPROVED invoice can be paid — the same bar
     * JobAssignmentController::approveQuote() sets for counting toward
     * a vendor's disbursement total. Part-payments are allowed (an
     * invoice can have several payments), but the running total can
     * never exceed the approved invoice amount, so a typo'd extra zero
     * is caught here rather than after the money has moved.
     */
    public function store(Request $request, JobAssignment $jobAssignment): RedirectResponse
    {
        abort_unless(
            $jobAssignment->quote_status === 'approved',
            422,
            'Only an approved invoice can be paid. Approve the invoice first.'
        );

        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'method' => ['required', Rule::in(VendorPayment::METHODS)],
            'transaction_ref' => ['nullable', 'string', 'max:255'],
            'paid_at' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:2000'],
            // The payment certificate / receipt. Optional at this point
            // so a payment can be recorded immediately and the receipt
            // attached later (see update()).
            'receipt' => ['nullable', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'],
        ]);

        $outstanding = $this->outstandingFor($jobAssignment);

        abort_if(
            round((float) $validated['amount'], 2) > round($outstanding, 2),
            422,
            'That is more than the outstanding balance on this invoice (₦'.number_format($outstanding, 2).').'
        );

        $attributes = [
            'job_assignment_id' => $jobAssignment->id,
            // Taken from the assignment, never from request input.
            'vendor_id' => $jobAssignment->vendor_id,
            'paid_by' => $request->user()->id,
            'amount' => round((float) $validated['amount'], 2),
            'method' => $validated['method'],
            'transaction_ref' => $validated['transaction_ref'] ?? null,
            'paid_at' => $validated['paid_at'] ?? now(),
            'note' => $validated['note'] ?? null,
            'confirmation_status' => 'pending',
        ];

        if ($request->hasFile('receipt')) {
            $attributes = array_merge($attributes, $this->storeReceipt($request));
        }

        $payment = VendorPayment::create($attributes);

        $jobAssignment->vendor?->user?->notify(new VendorPaymentRecordedNotification($payment));

        return back()->with('status', 'Payment recorded and sent to the vendor to confirm.');
    }

    /**
     * Attach or replace the payment certificate/receipt on a payment
     * that was already recorded. Re-opens confirmation: a vendor who
     * already confirmed against the old document shouldn't stay
     * "confirmed" against a different one.
     */
    public function update(Request $request, VendorPayment $vendorPayment): RedirectResponse
    {
        $request->validate([
            'receipt' => ['required', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'],
        ]);

        // Replace, not accumulate — a payment holds one receipt at a
        // time (same handling as VendorController::update's document).
        if ($vendorPayment->receipt_path) {
            Storage::disk('local')->delete($vendorPayment->receipt_path);
        }

        $vendorPayment->update(array_merge($this->storeReceipt($request), [
            'confirmation_status' => 'pending',
            'confirmation_notes' => null,
            'confirmed_at' => null,
        ]));

        $vendorPayment->vendor?->user?->notify(new VendorPaymentRecordedNotification($vendorPayment));

        return back()->with('status', 'Receipt uploaded.');
    }

    /**
     * Streams the payment certificate/receipt. Readable by admin/staff,
     * or by the vendor the payment belongs to — never by another
     * vendor. Same disk + response pattern as
     * VendorJobController::downloadFile.
     */
    public function receipt(Request $request, VendorPayment $vendorPayment)
    {
        abort_unless($vendorPayment->receipt_path, 404);

        $user = $request->user();
        $isInternal = $user->hasRole('admin') || $user->hasRole('staff');
        $ownsIt = $user->vendor && $user->vendor->id === $vendorPayment->vendor_id;

        abort_unless($isInternal || $ownsIt, 403);

        return Storage::disk('local')->response(
            $vendorPayment->receipt_path,
            $vendorPayment->receipt_original_name,
            ['Content-Type' => $vendorPayment->receipt_mime_type]
        );
    }

    /** Vendor acknowledges that this payment actually reached them. */
    public function confirm(Request $request, VendorPayment $vendorPayment): RedirectResponse
    {
        $this->authorizeVendor($request, $vendorPayment);

        $vendorPayment->update([
            'confirmation_status' => 'confirmed',
            'confirmation_notes' => null,
            'confirmed_at' => now(),
        ]);

        $vendorPayment->paidBy?->notify(new VendorPaymentConfirmedNotification($vendorPayment));

        return back()->with('status', 'Payment confirmed. Thank you.');
    }

    /**
     * Vendor flags a problem — wrong amount, money never arrived. Kept
     * as its own state rather than just a chat message so admin can see
     * it on the vendor page next to the payment itself.
     */
    public function dispute(Request $request, VendorPayment $vendorPayment): RedirectResponse
    {
        $this->authorizeVendor($request, $vendorPayment);

        $validated = $request->validate([
            'confirmation_notes' => ['required', 'string', 'max:2000'],
        ]);

        $vendorPayment->update([
            'confirmation_status' => 'disputed',
            'confirmation_notes' => $validated['confirmation_notes'],
            'confirmed_at' => null,
        ]);

        $vendorPayment->paidBy?->notify(new VendorPaymentConfirmedNotification($vendorPayment));

        return back()->with('status', 'Issue raised with the admin team.');
    }

    /**
     * Remove a payment recorded in error. Deliberately blocked once the
     * vendor has confirmed it — at that point it's a record of money
     * that moved, not a mistake to tidy away.
     */
    public function destroy(VendorPayment $vendorPayment): RedirectResponse
    {
        abort_if(
            $vendorPayment->confirmation_status === 'confirmed',
            422,
            'This payment has been confirmed by the vendor and can no longer be deleted.'
        );

        if ($vendorPayment->receipt_path) {
            Storage::disk('local')->delete($vendorPayment->receipt_path);
        }

        $vendorPayment->delete();

        return back()->with('status', 'Payment removed.');
    }

    /**
     * What's still unpaid on this invoice: the approved total minus
     * everything already recorded against it. Disputed payments still
     * count as recorded — the money was sent; a dispute is resolved by
     * correcting or deleting that payment, not by silently freeing up
     * headroom to send it twice.
     */
    private function outstandingFor(JobAssignment $jobAssignment): float
    {
        $paid = (float) $jobAssignment->payments()->sum('amount');

        return max(0, (float) $jobAssignment->quoted_amount - $paid);
    }

    /** @return array<string, mixed> */
    private function storeReceipt(Request $request): array
    {
        $file = $request->file('receipt');

        return [
            'receipt_path' => $file->store('vendor-payment-receipts', 'local'),
            'receipt_original_name' => $file->getClientOriginalName(),
            'receipt_mime_type' => $file->getMimeType(),
            'receipt_size_bytes' => $file->getSize(),
        ];
    }

    /**
     * Confirms the current user is the vendor this payment belongs to —
     * never trust the {vendorPayment} route param alone. Mirrors
     * VendorJobController::authorizeOwnership.
     */
    private function authorizeVendor(Request $request, VendorPayment $vendorPayment): void
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor || $vendorPayment->vendor_id !== $vendor->id, 403);
    }
}
