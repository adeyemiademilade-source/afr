<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Http\Controllers\Controller;
use App\Models\DocumentRequest;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Support\DocumentRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Admin / staff asking the client for one more document ("please send us X")
 * on a case, one of its filings, or a standalone order — the counterpart of
 * what advisors do from My Cases. Same rules and the same client experience
 * (App\Support\DocumentRequests); the client answers by uploading against it.
 *
 * Routes (routes/admin.php, behind each record's module like its other actions):
 *   POST   engagements/{engagement}/document-requests
 *   DELETE engagements/{engagement}/document-requests/{documentRequest}
 *   POST   service-orders/{serviceOrder}/document-requests
 *   DELETE service-orders/{serviceOrder}/document-requests/{documentRequest}
 *
 * Vendors reach these pages for work they've been assigned, but never ask the
 * client for anything.
 */
class DocumentRequestController extends Controller
{
    use GuardsVendorMutations;

    public function storeForEngagement(Request $request, Engagement $engagement): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:160'],
            'note' => ['nullable', 'string', 'max:1000'],
            // Omitted = the case as a whole; otherwise one of its filings.
            'service_order_id' => ['nullable', 'integer'],
        ]);

        $target = $engagement;

        if (! empty($validated['service_order_id'])) {
            $target = $engagement->serviceOrders()->whereKey($validated['service_order_id'])->first();

            if (! $target) {
                throw ValidationException::withMessages(['service_order_id' => 'That filing is not part of this case.']);
            }
        }

        return $this->flash(DocumentRequests::create($request->user(), $target, $validated, byAdvisor: false));
    }

    public function storeForOrder(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:160'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        return $this->flash(DocumentRequests::create($request->user(), $serviceOrder, $validated, byAdvisor: false));
    }

    public function destroyForEngagement(Engagement $engagement, DocumentRequest $documentRequest): RedirectResponse
    {
        $this->denyVendor();

        // The request must belong to this case — its own, or one of its filings'.
        $belongs = ($documentRequest->documentable_type === Engagement::class && (int) $documentRequest->documentable_id === $engagement->id)
            || ($documentRequest->documentable_type === ServiceOrder::class
                && $engagement->serviceOrders()->whereKey($documentRequest->documentable_id)->exists());

        abort_unless($belongs, 404);

        return $this->flash(DocumentRequests::cancel($documentRequest));
    }

    public function destroyForOrder(ServiceOrder $serviceOrder, DocumentRequest $documentRequest): RedirectResponse
    {
        $this->denyVendor();

        abort_unless(
            $documentRequest->documentable_type === ServiceOrder::class && (int) $documentRequest->documentable_id === $serviceOrder->id,
            404
        );

        return $this->flash(DocumentRequests::cancel($documentRequest));
    }

    /** @param  array{0: string, 1: string}  $result */
    private function flash(array $result): RedirectResponse
    {
        return back()->with($result[0], $result[1]);
    }
}
