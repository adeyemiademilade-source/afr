<?php
namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdvisorController extends Controller
{
    public function show(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $client->load('advisor.user');

        return Inertia::render('client/advisor/Show', [
            'client' => $client->only(['id']),
            'advisor' => $client->advisor ? [
                'name' => $client->advisor->user->name,
                'title' => $client->advisor->title,
                'department' => $client->advisor->department,
                'email' => $client->advisor->user->email,
                'phone' => $client->advisor->user->phone,
                'bio' => $client->advisor->bio,
                'photo_url' => $client->advisor->photo_url,
            ] : null,
            'messages' => $client->messages()->with('sender:id,name')->orderBy('created_at')->get(),
        ]);
    }
}