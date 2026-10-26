<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Http\Controllers\Controller;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Support\AdvisorCases;
use App\Support\CaseDiscussion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Posting to the internal discussion on a case or order (reading is done by
 * the page controllers through App\Support\CaseDiscussion).
 *
 * Routes (routes/admin.php):
 *   POST engagements/{engagement}/discussion          admin/staff
 *   POST service-orders/{serviceOrder}/discussion     admin/staff
 *   POST my-cases/{engagement}/discussion             advisor on the case
 *   POST my-cases/orders/{serviceOrder}/discussion    advisor on the order
 *
 * The client never reaches any of these, and vendors are refused.
 */
class CaseDiscussionController extends Controller
{
    use GuardsVendorMutations;

    public function storeForEngagementAsStaff(Request $request, Engagement $engagement): RedirectResponse
    {
        $this->denyVendor();

        $target = $this->engagementTarget($request, $engagement, $this->validated($request), null);

        return $this->post($request, $target);
    }

    public function storeForOrderAsStaff(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $this->denyVendor();

        $this->validated($request);

        return $this->post($request, $serviceOrder);
    }

    public function storeForCase(Request $request, Engagement $engagement): RedirectResponse
    {
        $advisor = $this->advisor($request);
        $engagement->loadMissing('serviceOrders');

        abort_unless(AdvisorCases::isInvolved($engagement, $advisor), 403);

        $target = $this->engagementTarget($request, $engagement, $this->validated($request), $advisor);

        return $this->post($request, $target);
    }

    public function storeForOrder(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $advisor = $this->advisor($request);

        $held = AdvisorCases::orderIsMine($serviceOrder, $advisor)
            || ($serviceOrder->engagement && AdvisorCases::owns($serviceOrder->engagement, $advisor));

        abort_unless($held, 403);

        $this->validated($request);

        return $this->post($request, $serviceOrder);
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'body' => ['required', 'string', 'max:5000'],
            // Omitted = the case as a whole; otherwise one of its filings.
            'service_order_id' => ['nullable', 'integer'],
        ]);
    }

    /** The case itself, or the one filing of it the message is about. */
    private function engagementTarget(Request $request, Engagement $engagement, array $validated, $advisor): Engagement|ServiceOrder
    {
        if (empty($validated['service_order_id'])) {
            return $engagement;
        }

        $orders = $advisor
            ? AdvisorCases::visibleOrders($engagement, $advisor)
            : $engagement->serviceOrders()->get();

        $order = $orders->firstWhere('id', (int) $validated['service_order_id']);

        if (! $order) {
            throw ValidationException::withMessages(['service_order_id' => 'That filing is not part of this case.']);
        }

        return $order;
    }

    private function post(Request $request, Engagement|ServiceOrder $target): RedirectResponse
    {
        CaseDiscussion::post($request->user(), $target, $request->input('body'));

        return back()->with('status', 'Message posted.');
    }

    private function advisor(Request $request)
    {
        $advisor = $request->user()->advisor;

        abort_if(! $advisor, 403, 'No advisor profile is linked to this account.');

        return $advisor;
    }
}
