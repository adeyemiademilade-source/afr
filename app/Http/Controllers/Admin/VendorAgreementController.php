<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Notifications\VendorAgreementAcceptedNotification;
use App\Support\VendorAgreement;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Step 3 of vendor onboarding: the approved vendor reads and accepts the
 * service standards, commercial terms, confidentiality requirements and
 * partnership agreement (see App\Support\VendorAgreement for the wording).
 *
 * Open once DASformation has passed the vendor's screening — before that
 * there is nothing to agree to yet — and to already-active vendors, who
 * were approved before the agreement existed and may accept (or re-accept
 * an updated version) at any time.
 *
 * Routes (routes/admin.php, role:vendor):
 *   GET  my-agreement
 *   POST my-agreement
 */
class VendorAgreementController extends Controller
{
    public function show(Request $request): Response
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        return Inertia::render('admin/dashboards/vendor-agreement', [
            'agreement' => [
                'version' => VendorAgreement::version(),
                'clauses' => VendorAgreement::clauses(),
            ],
            'vendor' => [
                'name' => $vendor->name,
                'can_accept' => $this->canAccept($vendor),
                'accepted_at' => $vendor->agreement_accepted_at,
                'accepted_version' => $vendor->agreement_version,
                'is_current' => $vendor->hasAcceptedAgreement() && ! $vendor->agreementIsOutdated(),
                'verification_status' => $vendor->verification_status,
            ],
        ]);
    }

    public function accept(Request $request): RedirectResponse
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');
        abort_unless(
            $this->canAccept($vendor),
            422,
            'The partnership agreement opens once your documents have been verified.'
        );

        $request->validate(['accept' => ['accepted']]);

        $vendor->update([
            'agreement_version' => VendorAgreement::version(),
            'agreement_accepted_at' => now(),
            'agreement_accepted_ip' => $request->ip(),
        ]);

        // Only worth interrupting admin when this is what unblocks activation.
        if ($vendor->verification_status === Vendor::STATUS_UNDER_REVIEW && $vendor->screening_passed_at) {
            Notification::send(Vendor::reviewers(), new VendorAgreementAcceptedNotification($vendor));
        }

        return redirect()->route('admin.vendor.profile.edit')
            ->with('status', 'Thank you — the partnership agreement has been accepted.');
    }

    private function canAccept(Vendor $vendor): bool
    {
        return ! empty($vendor->screening_passed_at)
            || $vendor->verification_status === Vendor::STATUS_ACTIVE;
    }
}
