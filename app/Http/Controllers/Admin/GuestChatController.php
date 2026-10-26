<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Events\GuestMessageSent;
use App\Http\Controllers\Controller;
use App\Models\GuestConversation;
use App\Models\GuestMessage;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class GuestChatController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(UserRole::Admin->value);
        $advisor = $user->advisor;

        abort_unless($isAdmin || $advisor, 403, 'No advisor profile found for this account.');

        $conversations = GuestConversation::query()
            ->when(! $isAdmin, fn ($q) => $q->where('status', 'open')->orWhere('claimed_by_advisor_id', $advisor?->id))
            ->orderByDesc('last_message_at')
            ->get(['id', 'name', 'email', 'status', 'claimed_by_advisor_id', 'last_message_at']);

        \App\Support\Attention::flag($conversations);

        return Inertia::render('admin/guest-chat/Index', [
            'conversations' => $conversations,
            'advisorId' => $advisor?->id,
            'isAdmin' => $isAdmin,
        ]);
    }

    public function claim(Request $request, GuestConversation $guestConversation): RedirectResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(UserRole::Admin->value);
        $advisor = $user->advisor;

        abort_unless($isAdmin || $advisor, 403, 'No advisor profile found for this account.');
        abort_if($guestConversation->status !== 'open', 422, 'This conversation has already been claimed.');

        // Admin claims are tracked by leaving claimed_by_advisor_id null
        // (there's no Advisor row to point at) — status still flips to
        // 'claimed' so it drops out of the open queue for everyone else.
        $guestConversation->update([
            'status' => 'claimed',
            'claimed_by_advisor_id' => $advisor?->id,
        ]);

        return back()->with('status', 'Conversation claimed.');
    }

    public function show(Request $request, GuestConversation $guestConversation): Response
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(UserRole::Admin->value);
        $advisor = $user->advisor;

        abort_unless($isAdmin || $advisor, 403, 'No advisor profile found for this account.');
        abort_unless(
            $isAdmin
                || $guestConversation->status === 'open'
                || $guestConversation->claimed_by_advisor_id === $advisor?->id,
            403
        );

        return Inertia::render('admin/guest-chat/Show', [
            'conversation' => $guestConversation,
            'messages' => $guestConversation->messages()->orderBy('created_at')->get(),
        ]);
    }

    public function store(Request $request, GuestConversation $guestConversation): RedirectResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(UserRole::Admin->value);
        $advisor = $user->advisor;

        abort_unless(
            $isAdmin || ($advisor && $guestConversation->claimed_by_advisor_id === $advisor->id),
            403
        );

        $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $message = GuestMessage::create([
            'guest_conversation_id' => $guestConversation->id,
            'sender_type' => 'advisor',
            'sender_advisor_id' => $advisor?->id,
            'body' => $validated['body'],
        ]);

        $guestConversation->update(['last_message_at' => now()]);

        broadcast(new GuestMessageSent($message));

        return back();
    }
}