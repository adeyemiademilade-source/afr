<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketAttachment;
use App\Models\TicketMessage;
use App\Models\User;
use App\Support\Tickets;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The department side of customer service. Admin sees every ticket;
 * staff and advisors see the tickets of the departments they belong to
 * (and any assigned to them) — see Ticket::scopeVisibleTo. Gated by the
 * 'tickets' module in routes/admin.php.
 */
class TicketController extends Controller
{
    /** Roles that can be handed a ticket. */
    protected const WORKER_ROLES = [UserRole::Admin->value, UserRole::Staff->value, UserRole::Agent->value];

    protected function visible(Request $request, Ticket $ticket): Ticket
    {
        abort_unless(
            Ticket::visibleTo($request->user())->whereKey($ticket->id)->exists(),
            403,
            'That ticket belongs to a department you are not part of.'
        );

        return $ticket;
    }

    public function index(Request $request): Response
    {
        $user = $request->user();
        $isAdmin = $user->hasRole(UserRole::Admin->value);

        $status = $request->string('status')->toString() ?: 'active';
        $search = trim($request->string('search')->toString());
        $departmentId = $request->integer('department') ?: null;
        $assigned = $request->string('assigned')->toString();
        $priority = $request->string('priority')->toString();

        $base = Ticket::query()->visibleTo($user);

        $tickets = (clone $base)
            ->with(['department:id,name', 'assignee:id,name', 'client:id,name,reference'])
            ->when($status === 'active', fn ($q) => $q->active())
            ->when($status === 'waiting', fn ($q) => $q->awaitingStaff())
            ->when(array_key_exists($status, Ticket::STATUSES), fn ($q) => $q->where('status', $status))
            ->when($departmentId, fn ($q) => $q->where('department_id', $departmentId))
            ->when($assigned === 'mine', fn ($q) => $q->where('assigned_to', $user->id))
            ->when($assigned === 'unassigned', fn ($q) => $q->whereNull('assigned_to'))
            ->when(array_key_exists($priority, Ticket::PRIORITIES), fn ($q) => $q->where('priority', $priority))
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('subject', 'like', "%{$search}%")
                ->orWhere('reference', 'like', "%{$search}%")
                ->orWhereHas('client', fn ($c) => $c->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"))))
            ->orderByDesc('last_message_at')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Ticket $t) => Tickets::row($t, false));

        return Inertia::render('admin/tickets/Index', [
            'tickets' => $tickets,
            'filters' => [
                'status' => $status,
                'search' => $search,
                'department' => $departmentId,
                'assigned' => $assigned,
                'priority' => $priority,
            ],
            'stats' => [
                'waiting' => (clone $base)->awaitingStaff()->count(),
                'active' => (clone $base)->active()->count(),
                'unassigned' => (clone $base)->active()->whereNull('assigned_to')->count(),
                'mine' => (clone $base)->active()->where('assigned_to', $user->id)->count(),
            ],
            'statuses' => Tickets::statusLabels(false),
            'priorities' => Ticket::PRIORITIES,
            'departments' => Department::query()->orderBy('sort_order')->orderBy('name')->get(['id', 'name']),
            // Only admin sets up who works which department.
            'manage' => $isAdmin ? [
                'departments' => Department::query()->with('members:id,name')->orderBy('sort_order')->orderBy('name')
                    ->get()->map(fn (Department $d) => [
                        'id' => $d->id,
                        'name' => $d->name,
                        'is_active' => $d->is_active,
                        'accepts_tickets' => $d->accepts_tickets,
                        'support_email' => $d->support_email,
                        'member_ids' => $d->members->pluck('id')->all(),
                    ]),
                'workers' => $this->workers(),
            ] : null,
        ]);
    }

    public function show(Request $request, Ticket $ticket): Response
    {
        $this->visible($request, $ticket);
        $ticket->load(['department:id,name', 'assignee:id,name', 'client:id,name,reference,email,phone']);

        Tickets::markRead($request->user(), $ticket);

        $row = Tickets::row($ticket, false);
        $row['client'] = $ticket->client ? [
            'id' => $ticket->client->id,
            'name' => $ticket->client->name,
            'reference' => $ticket->client->reference,
            'email' => $ticket->client->email,
            'phone' => $ticket->client->phone,
        ] : null;

        return Inertia::render('admin/tickets/Show', [
            'ticket' => $row,
            'messages' => Tickets::messages($ticket, $request->user(), false),
            'statuses' => Tickets::statusLabels(false),
            'priorities' => Ticket::PRIORITIES,
            'departments' => Department::query()->where('is_active', true)->orderBy('sort_order')->orderBy('name')->get(['id', 'name']),
            'workers' => $this->workers(),
        ]);
    }

    public function reply(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->visible($request, $ticket);

        if ($ticket->isClosed()) {
            return back()->with('error', 'This ticket is closed. Reopen it before replying.');
        }

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
            ...Tickets::attachmentRules(),
        ]);

        Tickets::reply(
            $ticket,
            $request->user(),
            trim($validated['body']),
            TicketMessage::AUTHOR_STAFF,
            $request->file('attachments', []),
        );

        return back()->with('status', 'Reply sent — the client has been emailed.');
    }

    /** Open / download a file from the thread — only on a ticket this person may work. */
    public function attachment(Request $request, Ticket $ticket, TicketAttachment $attachment)
    {
        $this->visible($request, $ticket);

        return Tickets::download($ticket, $attachment);
    }

    /**
     * Status, priority, department and assignee, each optional — the page
     * posts whichever the person changed.
     */
    public function update(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->visible($request, $ticket);

        $validated = $request->validate([
            'status' => ['sometimes', Rule::in(array_keys(Ticket::STATUSES))],
            'priority' => ['sometimes', Rule::in(array_keys(Ticket::PRIORITIES))],
            'department_id' => ['sometimes', Rule::exists('departments', 'id')->where('is_active', true)],
            'assigned_to' => ['sometimes', 'nullable', Rule::exists('users', 'id')
                ->whereIn('role', self::WORKER_ROLES)->whereNull('disabled_at')],
        ]);

        $user = $request->user();
        $previousAssignee = $ticket->assigned_to;

        $plain = collect($validated)->only(['priority', 'department_id', 'assigned_to'])->all();

        if ($plain) {
            $ticket->forceFill($plain)->save();
        }

        if (isset($validated['status'])) {
            Tickets::setStatus($ticket, $validated['status'], $user, false);
        }

        if (array_key_exists('assigned_to', $validated)
            && $validated['assigned_to']
            && (int) $validated['assigned_to'] !== (int) $previousAssignee) {
            Tickets::notifyAssigned($ticket, User::findOrFail($validated['assigned_to']), $user);
        }

        return back()->with('status', 'Ticket updated.');
    }

    /** @return \Illuminate\Support\Collection<int, array{id: int, name: string, role: string}> */
    protected function workers()
    {
        return User::query()
            ->whereIn('role', self::WORKER_ROLES)
            ->whereNull('disabled_at')
            ->orderBy('name')
            ->get(['id', 'name', 'role'])
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name, 'role' => $u->role instanceof \BackedEnum ? $u->role->value : (string) $u->role]);
    }
}
