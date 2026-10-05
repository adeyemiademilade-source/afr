<?php
namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Support\ClientAdvisors;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdvisorController extends Controller
{
    /**
     * "My Advisors" — every advisor working on this client's account, each
     * with the orders they are handling. The grouping lives in
     * ClientAdvisors so the dashboard preview shows exactly the same data.
     */
    public function show(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $grouped = ClientAdvisors::for($client);

        return Inertia::render('client/advisor/Show', [
            'client' => $client->only(['id']),
            'advisors' => $grouped['advisors'],
            'unassigned_orders' => $grouped['unassigned'],
            'messages' => $client->messages()->with('sender:id,name')->orderBy('created_at')->get(),
        ]);
    }
}
