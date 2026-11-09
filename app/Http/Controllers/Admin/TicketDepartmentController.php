<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Department;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Admin-only: how a department takes tickets — whether clients can pick
 * it, its shared inbox, and which staff / advisors work its queue.
 */
class TicketDepartmentController extends Controller
{
    public function update(Request $request, Department $department): RedirectResponse
    {
        abort_unless($request->user()->hasRole(UserRole::Admin->value), 403);

        $validated = $request->validate([
            'accepts_tickets' => ['required', 'boolean'],
            'support_email' => ['nullable', 'email', 'max:190'],
            'member_ids' => ['present', 'array'],
            'member_ids.*' => ['integer', Rule::exists('users', 'id')->whereIn('role', [
                UserRole::Admin->value, UserRole::Staff->value, UserRole::Agent->value,
            ])],
        ]);

        $department->update([
            'accepts_tickets' => $validated['accepts_tickets'],
            'support_email' => filled($validated['support_email'] ?? null) ? trim($validated['support_email']) : null,
        ]);

        $department->members()->sync($validated['member_ids']);

        return back()->with('status', "{$department->name} updated.");
    }
}
