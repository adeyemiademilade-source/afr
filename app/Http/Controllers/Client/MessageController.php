<?php
namespace App\Http\Controllers\Client;

use App\Events\MessageSent;
use App\Http\Controllers\Controller;
use App\Models\Message;
use App\Support\AdvisorClients;
use Illuminate\Http\Request;

class MessageController extends Controller
{
    public function store(Request $request): \Illuminate\Http\JsonResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless(AdvisorClients::chatAdvisorFor($client), 422, 'No advisor assigned yet.');

        // The advisor closed this session — the client can't post until it's reopened.
        if ($client->chat_closed_at) {
            return response()->json(['message' => 'This chat session is closed.', 'closed' => true], 423);
        }

        $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $message = Message::create([
            'client_id' => $client->id,
            'sender_id' => $request->user()->id,
            'body' => $validated['body'],
        ])->load('sender:id,name');

        broadcast(new MessageSent($message))->toOthers();

        return response()->json($message);
    }
}