<?php

namespace App\Http\Controllers\Admin;

use App\Events\MessageSent;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Message;
use App\Support\AdvisorClients;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdvisorChatController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        abort_unless(
            $user->advisor || AdvisorClients::isAdmin($user),
            403,
            'No advisor profile found for this account.'
        );

        return Inertia::render('admin/chat/Index', [
            'clients' => AdvisorClients::inbox($user),
        ]);
    }

    public function show(Request $request, Client $client): Response
    {
        $user = $request->user();

        abort_unless(AdvisorClients::canChat($user, $client), 403);

        $messages = $client->messages()
            ->with('sender:id,name')
            ->oldest()
            ->get();

        $client->messages()
            ->whereNull('read_at')
            ->where('sender_id', '!=', $user->id)
            ->update(['read_at' => now()]);

        return Inertia::render('admin/chat/Show', [
            'client' => $client->only(['id', 'name', 'advisor_id', 'chat_closed_at']),
            'messages' => $messages,
        ]);
    }

    public function store(Request $request, Client $client): \Illuminate\Http\JsonResponse
    {
        $user = $request->user();

        abort_unless(AdvisorClients::canChat($user, $client), 403);

        if ($client->chat_closed_at) {
            return response()->json(['message' => 'This chat session is closed.', 'closed' => true], 423);
        }

        $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $message = Message::create([
            'client_id' => $client->id,
            'sender_id' => $user->id,
            'body' => $validated['body'],
        ])->load('sender:id,name');

        broadcast(new MessageSent($message))->toOthers();

        return response()->json($message);
    }

    /** End the session — the client can no longer post until it is reopened. */
    public function close(Request $request, Client $client): \Illuminate\Http\JsonResponse
    {
        abort_unless(AdvisorClients::canChat($request->user(), $client), 403);

        $client->forceFill(['chat_closed_at' => now()])->save();

        return response()->json(['closed' => true]);
    }

    public function reopen(Request $request, Client $client): \Illuminate\Http\JsonResponse
    {
        abort_unless(AdvisorClients::canChat($request->user(), $client), 403);

        $client->forceFill(['chat_closed_at' => null])->save();

        return response()->json(['closed' => false]);
    }
}
