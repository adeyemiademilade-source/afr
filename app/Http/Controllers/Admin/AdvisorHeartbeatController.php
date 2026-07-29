<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class AdvisorHeartbeatController extends Controller
{
    public function ping(Request $request)
    {
        $advisor = $request->user()->advisor;
        abort_unless($advisor, 403, 'No advisor profile found for this account.');

        $advisor->update(['last_seen_at' => now()]);

        return response()->json(['ok' => true]);
    }
}