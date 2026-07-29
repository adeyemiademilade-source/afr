<?php
namespace App\Http\Controllers\Client;

use App\Events\MessageSent;
use App\Http\Controllers\Controller;
use App\Models\Message;
use Illuminate\Http\Request;

class MessageController extends Controller
{
    public function store(Request $request): \Illuminate\Http\JsonResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($client->advisor, 422, 'No advisor assigned yet.');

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