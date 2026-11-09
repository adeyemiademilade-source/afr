<?php

namespace App\Http\Controllers;

use App\Events\GuestConversationStarted;
use App\Events\GuestMessageSent;
use App\Models\Advisor;
use App\Models\GuestConversation;
use App\Models\GuestMessage;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class GuestChatController extends Controller
{
    /**
     * Public — polled by the homepage widget to decide whether to show
     * the chat icon at all. "Online" = any advisor whose last_seen_at
     * heartbeat landed within the last 45 seconds (30s ping interval +
     * a buffer for network jitter).
     */
    public function availability()
    {
        $online = Advisor::where('last_seen_at', '>=', now()->subSeconds(45))->exists();

        return response()->json(['online' => $online]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $conversation = GuestConversation::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'visitor_token' => Str::random(40),
            'status' => 'open',
            'last_message_at' => now(),
        ]);

        $message = GuestMessage::create([
            'guest_conversation_id' => $conversation->id,
            'sender_type' => 'visitor',
            'body' => $validated['body'],
        ]);

        broadcast(new GuestConversationStarted($conversation));
        broadcast(new GuestMessageSent($message));

        return response()->json([
            'conversation_id' => $conversation->id,
            'visitor_token' => $conversation->visitor_token,
            'messages' => [$message->only(['id', 'body', 'sender_type', 'created_at'])],
        ]);
    }

    /**
     * Re-fetch full history — used when the widget reloads and needs to
     * restore an in-progress conversation from localStorage.
     */
    public function show(Request $request, GuestConversation $guestConversation)
    {
        $this->authorizeVisitor($request, $guestConversation);

        return response()->json([
            'conversation_id' => $guestConversation->id,
            'status' => $guestConversation->status,
            'messages' => $guestConversation->messages()->orderBy('created_at')->get(['id', 'body', 'sender_type', 'created_at']),
        ]);
    }

    public function sendMessage(Request $request, GuestConversation $guestConversation)
    {
        $this->authorizeVisitor($request, $guestConversation);

        $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $message = GuestMessage::create([
            'guest_conversation_id' => $guestConversation->id,
            'sender_type' => 'visitor',
            'body' => $validated['body'],
        ]);

        $guestConversation->update(['last_message_at' => now()]);

        broadcast(new GuestMessageSent($message));

        return response()->json($message->only(['id', 'body', 'sender_type', 'created_at']));
    }

    /**
     * The visitor_token (never exposed except at creation) is what
     * proves this request actually owns the conversation — without it,
     * anyone could guess a numeric conversation ID and post as that
     * visitor.
     */
    protected function authorizeVisitor(Request $request, GuestConversation $conversation): void
    {
        abort_unless(
            hash_equals((string) $conversation->visitor_token, (string) $request->header('X-Visitor-Token', '')),
            403
        );
    }
}