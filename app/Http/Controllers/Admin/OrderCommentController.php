<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Engagement;
use App\Models\OrderComment;
use App\Models\ServiceOrder;
use App\Notifications\OrderCommentNotification;
use App\Support\OrderComments;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Staff replies in the comment threads a client started on a service
 * order or a package order (Client\OrderCommentController). Replies
 * only — staff don't open threads on arbitrary items, so a thread here
 * always exists because the client raised it.
 */
class OrderCommentController extends Controller
{
    public function store(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $serviceOrder->load(['service.serviceType', 'documents', 'client.user']);

        return $this->reply($request, $serviceOrder);
    }

    public function storeForEngagement(Request $request, Engagement $engagement): RedirectResponse
    {
        $engagement->load(['package', 'documents', 'serviceOrders.service', 'serviceOrders.documents', 'client.user']);

        return $this->reply($request, $engagement);
    }

    protected function reply(Request $request, ServiceOrder|Engagement $order): RedirectResponse
    {
        // The admin area is shared with vendor accounts (see
        // GuardsVendorMutations); a vendor never talks to the client.
        abort_if($request->user()->hasRole('vendor'), 403);

        $validated = $request->validate([
            'target_type' => ['required', Rule::in(OrderComment::TARGET_TYPES)],
            'target_key' => ['required', 'string', 'max:191'],
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $targets = OrderComments::targets($order);
        $targetKey = $validated['target_type'] . ':' . $validated['target_key'];
        abort_unless(isset($targets[$targetKey]), 422, 'That item is not part of this order.');

        $hasThread = $order->comments()
            ->where('target_type', $validated['target_type'])
            ->where('target_key', $validated['target_key'])
            ->exists();
        abort_unless($hasThread, 422, 'Replies can only be added to a thread the client started.');

        $comment = $order->comments()->create([
            'user_id' => $request->user()->id,
            'target_type' => $validated['target_type'],
            'target_key' => $validated['target_key'],
            'body' => $validated['body'],
        ]);

        $order->client?->user?->notify(
            new OrderCommentNotification($comment, 'client', $targets[$targetKey]),
        );

        return back()->with('status', 'Reply posted.');
    }
}
