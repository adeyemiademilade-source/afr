<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Engagement;
use App\Models\OrderComment;
use App\Models\ServiceOrder;
use App\Notifications\OrderCommentNotification;
use App\Support\OrderComments;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\Rule;

/**
 * The client's side of the comment threads on an order's documents
 * (DASFORMATION's and their own) and intake answers — for a standalone
 * service order and for a package order (Engagement). Staff reply from
 * Admin\OrderCommentController.
 */
class OrderCommentController extends Controller
{
    public function store(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $serviceOrder->load(['service.serviceType', 'advisor.user', 'documents']);

        return $this->post($request, $serviceOrder);
    }

    public function storeForEngagement(Request $request, Engagement $engagement): RedirectResponse
    {
        $engagement->load(['package', 'advisor.user', 'documents', 'serviceOrders.service', 'serviceOrders.documents']);

        return $this->post($request, $engagement);
    }

    protected function post(Request $request, ServiceOrder|Engagement $order): RedirectResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($order->client_id === $client->id, 403);

        $validated = $request->validate([
            'target_type' => ['required', Rule::in(OrderComment::TARGET_TYPES)],
            'target_key' => ['required', 'string', 'max:191'],
            'body' => ['required', 'string', 'max:2000'],
        ]);

        // Only things that are actually on this order can carry a
        // thread — never trust a document id / question key from the
        // request on its own.
        $targets = OrderComments::targets($order);
        $targetKey = $validated['target_type'] . ':' . $validated['target_key'];
        abort_unless(isset($targets[$targetKey]), 422, 'That item is not part of this order.');

        $comment = $order->comments()->create([
            'user_id' => $request->user()->id,
            'target_type' => $validated['target_type'],
            'target_key' => $validated['target_key'],
            'body' => $validated['body'],
        ]);

        Notification::send(
            OrderComments::staffRecipients($order),
            new OrderCommentNotification($comment, 'staff', $targets[$targetKey]),
        );

        return back()->with('status', 'Comment posted.');
    }

    /**
     * A client can take back their own comment — never staff's.
     */
    public function destroy(Request $request, OrderComment $comment): RedirectResponse
    {
        $clientId = $request->user()->client?->id;

        abort_unless($comment->user_id === $request->user()->id, 403);
        abort_unless($clientId && $comment->subject()?->client_id === $clientId, 403);

        $comment->delete();

        return back()->with('status', 'Comment removed.');
    }
}
