<?php

namespace App\Http\Controllers\Admin;

use App\Events\VendorMessageSent;
use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Models\VendorMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Chat between a vendor and the internal team, for negotiating job
 * details/pricing outside the formal invoice flow (see
 * VendorJobController::submitQuote and Admin\JobAssignmentController::
 * approveQuote()/returnQuote() for the structured side of that
 * negotiation — this is the free-form conversation alongside it).
 *
 * One flat thread per vendor, same shape as the existing client<->
 * advisor chat (Message/AdvisorChatController): every admin/staff user
 * shares the same inbox for a given vendor (it's the team talking to
 * the vendor, not one staff member's private line), while the vendor
 * side is always just their own single thread.
 *
 * Routes (routes/admin.php):
 *   Admin/staff — role:admin,staff:
 *     GET  vendor-chat                    index   (inbox — every vendor + latest message/unread count)
 *     GET  vendor-chat/{vendor}           show    (one vendor's thread)
 *     POST vendor-chat/{vendor}/messages  store
 *
 * There is no vendor-facing side: vendors no longer have a Messages page
 * (my-messages routes removed), so this inbox is admin/staff-only.
 */
class VendorChatController extends Controller
{
    public function index(Request $request): Response
    {
        $vendors = Vendor::query()
            ->with(['messages' => fn ($q) => $q->latest()->limit(1)])
            ->orderBy('name')
            ->get(['id', 'name', 'category'])
            ->map(function (Vendor $vendor) use ($request) {
                $vendor->latest_message = $vendor->messages->first();
                $vendor->unread_count = $vendor->messages()
                    ->whereNull('read_at')
                    ->where('sender_id', '!=', $request->user()->id)
                    ->count();
                unset($vendor->messages);

                return $vendor;
            });

        return Inertia::render('admin/vendor-chat/Index', [
            'vendors' => $vendors,
        ]);
    }

    public function show(Request $request, Vendor $vendor): Response
    {
        return $this->renderThread($vendor, $request->user());
    }

    public function store(Request $request, Vendor $vendor): JsonResponse
    {
        return $this->storeMessage($request, $vendor);
    }

    private function renderThread(Vendor $vendor, $currentUser): Response
    {
        $messages = $vendor->messages()
            ->with('sender:id,name')
            ->oldest()
            ->get();

        // Mark whatever the OTHER side sent as read now that this side
        // has opened the thread — same pattern as AdvisorChatController.
        $vendor->messages()
            ->whereNull('read_at')
            ->where('sender_id', '!=', $currentUser->id)
            ->update(['read_at' => now()]);

        return Inertia::render('admin/vendor-chat/Show', [
            'vendor' => $vendor->only(['id', 'name']),
            'messages' => $messages,
        ]);
    }

    private function storeMessage(Request $request, Vendor $vendor): JsonResponse
    {
        $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $message = VendorMessage::create([
            'vendor_id' => $vendor->id,
            'sender_id' => $request->user()->id,
            'body' => $validated['body'],
        ])->load('sender:id,name');

        broadcast(new VendorMessageSent($message))->toOthers();

        return response()->json($message);
    }
}
