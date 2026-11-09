<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketAttachment;
use App\Models\TicketMessage;
use App\Support\Tickets;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The client's side of customer service: raise a ticket to a department
 * and follow the thread. Department staff answer from Admin\TicketController;
 * every message on either side is also emailed to the other.
 */
class TicketController extends Controller
{
    protected function client(Request $request)
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        return $client;
    }

    /** A client only ever reaches their own tickets. */
    protected function own(Request $request, Ticket $ticket): Ticket
    {
        abort_unless($ticket->client_id === $this->client($request)->id, 403);

        return $ticket;
    }

    public function index(Request $request): Response
    {
        $client = $this->client($request);

        $filter = $request->string('status')->toString();
        $search = trim($request->string('search')->toString());

        $tickets = Ticket::query()
            ->where('client_id', $client->id)
            ->with(['department:id,name', 'assignee:id,name', 'client:id,name,reference'])
            ->when($filter === 'closed', fn ($q) => $q->whereIn('status', [Ticket::STATUS_RESOLVED, Ticket::STATUS_CLOSED]))
            ->when($filter === 'open' || $filter === '', fn ($q) => $q->active())
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('subject', 'like', "%{$search}%")
                ->orWhere('reference', 'like', "%{$search}%")))
            ->orderByDesc('last_message_at')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Ticket $t) => Tickets::row($t, true));

        return Inertia::render('client/support/Index', [
            'tickets' => $tickets,
            'filters' => ['status' => $filter ?: 'open', 'search' => $search],
            'counts' => [
                'open' => Ticket::where('client_id', $client->id)->active()->count(),
                'awaiting_you' => Ticket::where('client_id', $client->id)
                    ->where('status', Ticket::STATUS_AWAITING_CLIENT)->count(),
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $this->client($request);

        return Inertia::render('client/support/Create', [
            'departments' => Department::query()
                ->where('is_active', true)
                ->where('accepts_tickets', true)
                ->orderBy('sort_order')->orderBy('name')
                ->get(['id', 'name']),
            'priorities' => Ticket::PRIORITIES,
            // /portal/support/create?department=3 pre-selects a department.
            'preselected' => $request->integer('department') ?: null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->client($request);

        $validated = $request->validate([
            'department_id' => ['required', Rule::exists('departments', 'id')
                ->where('is_active', true)->where('accepts_tickets', true)],
            'subject' => ['required', 'string', 'max:160'],
            'priority' => ['required', Rule::in(array_keys(Ticket::PRIORITIES))],
            'body' => ['required', 'string', 'max:5000'],
            ...Tickets::attachmentRules(),
        ], [
            'department_id.required' => 'Choose the department this is for.',
            'department_id.exists' => 'That department is not available for tickets.',
        ]);

        $ticket = Tickets::open(
            $request->user(),
            Department::findOrFail($validated['department_id']),
            trim($validated['subject']),
            $validated['priority'],
            trim($validated['body']),
            $request->file('attachments', []),
        );

        return redirect()->route('portal.support.show', $ticket)
            ->with('status', "Ticket {$ticket->reference} sent. We've emailed you a copy.");
    }

    public function show(Request $request, Ticket $ticket): Response
    {
        $this->own($request, $ticket);
        $ticket->load(['department:id,name', 'assignee:id,name', 'client:id,name,reference']);

        Tickets::markRead($request->user(), $ticket);

        return Inertia::render('client/support/Show', [
            'ticket' => Tickets::row($ticket, true),
            'messages' => Tickets::messages($ticket, $request->user(), true),
        ]);
    }

    public function reply(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->own($request, $ticket);

        if ($ticket->isClosed()) {
            return back()->with('error', 'This ticket is closed. Reopen it to reply.');
        }

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
            ...Tickets::attachmentRules(),
        ]);

        Tickets::reply(
            $ticket,
            $request->user(),
            trim($validated['body']),
            TicketMessage::AUTHOR_CLIENT,
            $request->file('attachments', []),
        );

        return back()->with('status', 'Reply sent.');
    }

    /** Open / download a file from the thread — only on the client's own ticket. */
    public function attachment(Request $request, Ticket $ticket, TicketAttachment $attachment)
    {
        $this->own($request, $ticket);

        return Tickets::download($ticket, $attachment);
    }

    public function close(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->own($request, $ticket);

        Tickets::setStatus($ticket, Ticket::STATUS_CLOSED, $request->user(), true);

        return back()->with('status', 'Ticket closed.');
    }

    public function reopen(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->own($request, $ticket);

        if ($ticket->isActive()) {
            return back();
        }

        Tickets::setStatus($ticket, Ticket::STATUS_OPEN, $request->user(), true);

        return back()->with('status', 'Ticket reopened.');
    }
}
