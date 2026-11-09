import { Head, Link, router } from "@inertiajs/react";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { route } from "ziggy-js";

import {
  TicketPriorityBadge,
  TicketReplyBox,
  TicketStatusBadge,
  TicketThread,
  formatDateTime,
  type TicketMessageItem,
  type TicketRow,
} from "@/components/ticket-thread";

type Worker = { id: number; name: string; role: string };

interface Props {
  ticket: TicketRow;
  messages: TicketMessageItem[];
  statuses: Record<string, string>;
  priorities: Record<string, string>;
  departments: { id: number; name: string }[];
  workers: Worker[];
}

const FIELD =
  "w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

export default function Show({ ticket, messages, statuses, priorities, departments, workers }: Props) {
  const patch = (data: Record<string, string | number | null>) =>
    router.patch(route("admin.tickets.update", ticket.id), data, { preserveScroll: true });

  return (
    <>
      <Head title={`${ticket.reference} · ${ticket.subject}`} />

      <Link href={route("admin.tickets.index")} className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#373461] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All tickets
      </Link>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">{ticket.reference}</p>
          <h1 className="mt-0.5 font-serif text-lg font-semibold text-[#0A1F1C] md:text-2xl">{ticket.subject}</h1>
          <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">
            {ticket.client?.name} → {ticket.department} · Opened {formatDateTime(ticket.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(ticket.priority === "high" || ticket.priority === "urgent") && (
            <TicketPriorityBadge priority={ticket.priority} label={ticket.priority_label} />
          )}
          <TicketStatusBadge status={ticket.status} label={ticket.status_label} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-5">
            <TicketThread messages={messages} otherLabel="Client" />
          </div>

          {ticket.closed ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-3">
              <p className="text-[13px] text-[#0A1F1C]/60">This ticket is closed. Reopen it to reply.</p>
              <button
                type="button"
                onClick={() => patch({ status: "open" })}
                className="rounded-xl bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white"
              >
                Reopen ticket
              </button>
            </div>
          ) : (
            <TicketReplyBox
              action={route("admin.tickets.reply", ticket.id)}
              placeholder="Write your reply to the client…"
              note="The client sees this reply here and by email."
            />
          )}
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
            <div>
              <label htmlFor="t-status" className="mb-1 block text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                Status
              </label>
              <select id="t-status" value={ticket.status} onChange={(e) => patch({ status: e.target.value })} className={FIELD}>
                {Object.entries(statuses).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[#0A1F1C]/40">The client is emailed when this changes.</p>
            </div>

            <div>
              <label htmlFor="t-priority" className="mb-1 block text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                Priority
              </label>
              <select id="t-priority" value={ticket.priority} onChange={(e) => patch({ priority: e.target.value })} className={FIELD}>
                {Object.entries(priorities).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="t-dept" className="mb-1 block text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                Department
              </label>
              <select id="t-dept" value={ticket.department_id} onChange={(e) => patch({ department_id: Number(e.target.value) })} className={FIELD}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="t-assignee" className="mb-1 block text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                Assigned to
              </label>
              <select
                id="t-assignee"
                value={ticket.assigned_to ?? ""}
                onChange={(e) => patch({ assigned_to: e.target.value ? Number(e.target.value) : null })}
                className={FIELD}
              >
                <option value="">Unassigned</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                    {w.role === "agent" ? " (advisor)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {ticket.client && (
            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
              <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">Client</p>
              <p className="mt-1.5 text-[13.5px] font-semibold text-[#0A1F1C]">{ticket.client.name}</p>
              <p className="text-[12px] text-[#0A1F1C]/45">{ticket.client.reference}</p>
              {ticket.client.email && (
                <p className="mt-2 flex items-center gap-1.5 break-all text-[12.5px] text-[#0A1F1C]/70">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {ticket.client.email}
                </p>
              )}
              {ticket.client.phone && (
                <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#0A1F1C]/70">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {ticket.client.phone}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Support tickets", href: "/admin/tickets" },
    { title: "Ticket", href: "#" },
  ],
};
