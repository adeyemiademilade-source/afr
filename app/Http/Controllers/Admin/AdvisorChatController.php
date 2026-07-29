<?php

namespace App\Http\Controllers\Admin;

use App\Events\MessageSent;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdvisorChatController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $advisor = $user->advisor;

        abort_unless($advisor || $user->hasRole(\App\Enums\UserRole::Admin->value), 403, 'No advisor profile found for this account.');

        $clients = Client::query()
            ->when(! $user->hasRole(\App\Enums\UserRole::Admin->value), fn ($q) => $q->where('advisor_id', $advisor->id))
            ->with(['messages' => fn ($q) => $q->latest()->limit(1)])
            ->get(['id', 'name', 'advisor_id'])
            ->map(function ($client) use ($request) {
                $client->latest_message = $client->messages->first();
                $client->unread_count = $client->messages()->whereNull('read_at')
                    ->where('sender_id', '!=', $request->user()->id)
                    ->count();
                unset($client->messages);
                return $client;
            });

        return Inertia::render('admin/chat/Index', [
            'clients' => $clients,
        ]);
    }

    public function show(Request $request, Client $client): Response
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(\App\Enums\UserRole::Admin->value);
        $advisor = $user->advisor;

        abort_unless(
            $isAdmin || ($advisor && $client->advisor_id === $advisor->id),
            403
        );

        $messages = $client->messages()
            ->with('sender:id,name')
            ->oldest()
            ->get();

        $client->messages()
            ->whereNull('read_at')
            ->where('sender_id', '!=', $user->id)
            ->update(['read_at' => now()]);

        return Inertia::render('admin/chat/Show', [
            'client' => $client->only(['id', 'name', 'advisor_id']),
            'messages' => $messages,
        ]);
    }

    public function store(Request $request, Client $client): \Illuminate\Http\JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(\App\Enums\UserRole::Admin->value);
        $advisor = $user->advisor;

        abort_unless(
            $isAdmin || ($advisor && $client->advisor_id === $advisor->id),
            403
        );

        $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $message = Message::create([
            'client_id' => $client->id,
            'sender_id' => $user->id,
            'body' => $validated['body'],
        ])->load('sender:id,name');

        broadcast(new MessageSent($message))->toOthers();

        return response()->json($message);
    }

    // public function store(Request $request, Client $client): RedirectResponse
    // {
    //     $user = $request->user();
    //     $isAdmin = $user->hasRole(\App\Enums\UserRole::Admin->value);
    //     $advisor = $user->advisor;

    //     abort_unless(
    //         $isAdmin || ($advisor && $client->advisor_id === $advisor->id),
    //         403
    //     );

    //     $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);

    //     $message = Message::create([
    //         'client_id' => $client->id,
    //         'sender_id' => $user->id,
    //         'body' => $validated['body'],
    //     ]);

    //     broadcast(new MessageSent($message))->toOthers();

    //     return back();
    // }
}