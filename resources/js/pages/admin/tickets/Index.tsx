import { Head, Link, router } from "@inertiajs/react";
import { LifeBuoy, Search, Settings } from "lucide-react";
import { useState } from "react";
import { route } from "ziggy-js";

import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { TicketPriorityBadge, TicketStatusBadge, formatDateTime, type TicketRow } from "@/components/ticket-thread";

type Worker = { id: number; name: string; role: string };

type ManagedDepartment = {
  id: number;
  name: string;
  is_active: boolean;
  accepts_tickets: boolean;
  support_email: string | null;
  member_ids: number[];
};

interface Props {
  tickets: {
    data: TicketRow[];
    from: number | null;
    to: number | null;
    total: number;
    last_page: number;
    links: { url: string | null; label: string; active: boolean }[];
  };
  filters: { status: string; search: string; department: number | null; assigned: string; priority: string };
  stats: { waiting: number; active: number; unassigned: number; mine: number };
  statuses: Record<string, string>;
  priorities: Record<string, string>;
  departments: { id: number; name: string }[];
  manage: { departments: ManagedDepartment[]; workers: Worker[] } | null;
}

const FIELD =
  "rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

function DepartmentEditor({ department, workers }: { department: ManagedDepartment; workers: Worker[] }) {
  const [accepts, setAccepts] = useState(department.accepts_tickets);
  const [email, setEmail] = useState(department.support_email ?? "");
  const [members, setMembers] = useState<number[]>(department.member_ids);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: number) => setMembers((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  const save = () => {
    setBusy(true);
    setError(null);
    router.patch(
      route("admin.tickets.departments.update", department.id),
      { accepts_tickets: accepts, support_email: email.trim() || null, member_ids: members },
      {
        preserveScroll: true,
        onError: (errs) => setError(Object.values(errs)[0] ?? "Could not save."),
        onFinish: () => setBusy(false),
      },
    );
  };

  return (
    <div className="rounded-xl border border-[#0A1F1C]/10 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13.5px] font-semibold text-[#0A1F1C]">{department.name}</p>
        <label className="flex items-center gap-2 text-[12.5px] text-[#0A1F1C]/70">
          <input type="checkbox" checked={accepts} onChange={(e) => setAccepts(e.target.checked)} />
          Clients can pick it
        </label>
      </div>

      <label className="mt-2 block text-[11.5px] font-semibold text-[#0A1F1C]/55" htmlFor={`dept-email-${department.id}`}>
        Shared inbox (optional — copied on every ticket email)
      </label>
      <input
        id={`dept-email-${department.id}`}
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="support@yourcompany.com"
        className={`${FIELD} mt-1 w-full`}
      />

      <p className="mt-2 text-[11.5px] font-semibold text-[#0A1F1C]/55">Who works this queue</p>
      <p className="text-[11.5px] text-[#0A1F1C]/40">With nobody ticked, all admin and staff accounts are notified.</p>
      <div className="mt-1.5 grid max-h-36 gap-1 overflow-y-auto sm:grid-cols-2">
        {workers.map((w) => (
          <label key={w.id} className="flex items-center gap-2 text-[12.5px] text-[#0A1F1C]/80">
            <input type="checkbox" checked={members.includes(w.id)} onChange={() => toggle(w.id)} />
            <span className="truncate">{w.name}</span>
            <span className="text-[11px] capitalize text-[#0A1F1C]/40">{w.role === "agent" ? "advisor" : w.role}</span>
          </label>
        ))}
      </div>

      {error && <p className="mt-2 text-[12px] text-[#B3401F]">{error}</p>}
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="rounded-xl bg-[#373461] px-4 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

export default function Index({ tickets, filters, stats, statuses, priorities, departments, manage }: Props) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [managing, setManaging] = useState(false);

  const visit = (patch: Record<string, string | number | null>) => {
    const next = { ...filters, search, ...patch } as Record<string, string | number | null>;
    const params: Record<string, string | number> = {};
    Object.entries(next).forEach(([k, v]) => {
      if (v !== null && v !== "" && v !== undefined) params[k] = v;
    });
    router.get(route("admin.tickets.index"), params, { preserveState: true, replace: true });
  };

  const cards = [
    { label: "Awaiting reply", value: stats.waiting, onClick: () => visit({ status: "waiting", assigned: "" }), accent: stats.waiting > 0 },
    { label: "All active", value: stats.active, onClick: () => visit({ status: "active", assigned: "" }), accent: false },
    { label: "Unassigned", value: stats.unassigned, onClick: () => visit({ status: "active", assigned: "unassigned" }), accent: false },
    { label: "Assigned to me", value: stats.mine, onClick: () => visit({ status: "active", assigned: "mine" }), accent: false },
  ];

  return (
    <>
      <Head title="Support Tickets" />

      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-lg font-semibold text-[#0A1F1C] md:text-2xl">Support Tickets</h1>
          <p className="mt-0.5 text-[12.5px] text-[#0A1F1C]/50">Reports clients send to a department. Every reply is also emailed to the client.</p>
        </div>
        {manage && (
          <button
            type="button"
            onClick={() => setManaging(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[12.5px] font-semibold text-[#373461]"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Departments
          </button>
        )}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={c.onClick}
            className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-3 text-left transition hover:border-[#373461]/40"
          >
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">{c.label}</p>
            <p className={`mt-1 text-2xl font-semibold ${c.accent ? "text-[#B3401F]" : "text-[#0A1F1C]"}`}>{c.value}</p>
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            visit({ search });
          }}
          className="relative w-full sm:w-64"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0A1F1C]/35" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket, subject or client"
            aria-label="Search tickets"
            className={`${FIELD} w-full pl-9`}
          />
        </form>

        <select aria-label="Status" value={filters.status} onChange={(e) => visit({ status: e.target.value })} className={FIELD}>
          <option value="active">All active</option>
          <option value="waiting">Awaiting our reply</option>
          {Object.entries(statuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select aria-label="Department" value={filters.department ?? ""} onChange={(e) => visit({ department: e.target.value })} className={FIELD}>
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select aria-label="Assignment" value={filters.assigned} onChange={(e) => visit({ assigned: e.target.value })} className={FIELD}>
          <option value="">Anyone</option>
          <option value="mine">Assigned to me</option>
          <option value="unassigned">Unassigned</option>
        </select>

        <select aria-label="Priority" value={filters.priority} onChange={(e) => visit({ priority: e.target.value })} className={FIELD}>
          <option value="">Any priority</option>
          {Object.entries(priorities).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        {tickets.data.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <LifeBuoy className="mx-auto h-8 w-8 text-[#0A1F1C]/25" aria-hidden="true" />
            <p className="mt-3 text-[14px] font-semibold text-[#0A1F1C]">No tickets match</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last activity</th>
                </tr>
              </thead>
              <tbody>
                {tickets.data.map((t) => {
                  const waiting = (t.status === "open" || t.status === "in_progress") && t.last_message_by !== "staff";
                  return (
                    <tr key={t.id} className={`border-b border-[#0A1F1C]/6 last:border-0 hover:bg-[#0A1F1C]/[0.02] ${waiting ? "bg-[#FBF3E1]/40" : ""}`}>
                      <td className="px-4 py-3">
                        <Link href={route("admin.tickets.show", t.id)} className="block max-w-[280px] truncate font-semibold text-[#373461] hover:underline">
                          {t.subject}
                        </Link>
                        <span className="text-[11.5px] text-[#0A1F1C]/45">{t.reference}</span>
                      </td>
                      <td className="px-4 py-3">{t.client?.name ?? "—"}</td>
                      <td className="px-4 py-3">{t.department}</td>
                      <td className="px-4 py-3">{t.assignee ?? <span className="text-[#0A1F1C]/35">Unassigned</span>}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <TicketStatusBadge status={t.status} label={t.status_label} />
                          {(t.priority === "high" || t.priority === "urgent") && (
                            <TicketPriorityBadge priority={t.priority} label={t.priority_label} />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-[#0A1F1C]/55">{formatDateTime(t.last_message_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination paginator={tickets} />

      {managing && manage && (
        <Modal title="Ticket departments" onClose={() => setManaging(false)} size="wide">
          <p className="mb-3 text-[12.5px] text-[#0A1F1C]/55">
            Choose which departments clients can write to, an optional shared inbox for each, and who works its tickets.
          </p>
          <div className="space-y-3">
            {manage.departments.map((d) => (
              <DepartmentEditor key={d.id} department={d} workers={manage.workers} />
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [{ title: "Support tickets", href: "/admin/tickets" }],
};
