<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class AdvisorController extends Controller
{
    public function index(): Response
    {
        $advisors = Advisor::query()
            ->withCount('activeEngagements')
            ->latest()
            ->get();

        return Inertia::render('admin/advisors/Index', [
            'advisors' => $advisors,
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'unique:users,email'],
            'title' => ['required', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'max_cases' => ['required', 'integer', 'min:1'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => 'agent',
            'password' => Hash::make(str()->random(16)), // advisor sets their own via password-reset invite
            'email_verified_at' => now(),
        ]);

        Advisor::create([
            'user_id' => $user->id,
            'title' => $validated['title'],
            'department' => $validated['department'] ?? null,
            'location' => $validated['location'] ?? null,
            'status' => 'active',
            'max_cases' => $validated['max_cases'],
        ]);

        return back()->with('status', 'Advisor added.');
    }

    public function update(Request $request, Advisor $advisor): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'department' => ['sometimes', 'nullable', 'string', 'max:255'],
            'location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'status' => ['sometimes', 'in:active,inactive,suspended'],
            'max_cases' => ['sometimes', 'integer', 'min:1'],
        ]);

        $advisor->update($validated);

        return back()->with('status', 'Advisor updated.');
    }

    public function destroy(Advisor $advisor): \Illuminate\Http\RedirectResponse
    {
        $advisor->delete();

        return back()->with('status', 'Advisor removed.');
    }
}
