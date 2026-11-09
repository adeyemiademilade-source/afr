import { Head, Link, router } from "@inertiajs/react";
import { LifeBuoy, Plus, Search } from "lucide-react";
import { useState } from "react";
import { route } from "ziggy-js";

import Pagination from "@/components/admin/pagination";
import { TicketPriorityBadge, TicketStatusBadge, formatDateTime, type TicketRow } from "@/components/ticket-thread";

interface Props {
  tickets: {
    data: TicketRow[];
    from: number | null;
    to: number | null;
    total: number;
    last_page: number;
    links: { url: string | null; label: string; active: boolean }[];
  };
  filters: { status: string; search: string };
  counts: { open: number; awaiting_you: number };
}

const TABS = [
  { key: "open", label: "Open" },
  { key: "closed", label: "Resolved & closed" },
  { key: "all", label: "All" },
];

export default function Index({ tickets, filters, counts }: Props) {
  const [search, setSearch] = useState(filters.search ?? "");

  const visit = (params: Record<string, string>) =>
    router.get(route("portal.support.index"), params, { preserveState: true, replace: true });

  return (
    <>
      <Head title="Support Tickets" />

      <div className="mb-3 flex items-center justify-between gap-3 md:mb-4">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Support Tickets</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Send a report to the department that can help. You'll see replies here and by email.
          </p>
        </div>
        <Link
          href={route("portal.support.create")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Plus className="h-3.5 w-3.5 shrink-0 md:h-4 md:w-4" aria-hidden="true" />
          New ticket
        </Link>
      </div>

      {counts.awaiting_you > 0 && (
        <p className="mb-3 rounded-lg bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
          {counts.awaiting_you === 1 ? "1 ticket is" : `${counts.awaiting_you} tickets are`} waiting for your reply.
        </p>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-xl bg-[#0A1F1C]/[0.04] p-1" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={filters.status === t.key}
              onClick={() => visit({ status: t.key, search })}
              className={`rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ${
                filters.status === t.key ? "bg-white text-[#373461] shadow-sm" : "text-[#0A1F1C]/55"
              }`}
            >
              {t.label}
              {t.key === "open" && counts.open > 0 && <span className="ml-1.5 text-[#0A1F1C]/40">{counts.open}</span>}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            visit({ status: filters.status, search });
          }}
          className="relative w-full sm:w-64"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0A1F1C]/35" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subject or reference"
            aria-label="Search tickets"
            className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white py-2 pl-9 pr-3 text-[13px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          />
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        {tickets.data.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <LifeBuoy className="mx-auto h-8 w-8 text-[#0A1F1C]/25" aria-hidden="true" />
            <p className="mt-3 text-[14px] font-semibold text-[#0A1F1C]">No tickets here</p>
            <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">Need help with something? Send a report to the right department.</p>
            <Link
              href={route("portal.support.create")}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New ticket
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-[#0A1F1C]/6">
            {tickets.data.map((t) => (
              <li key={t.id}>
                <Link
                  href={route("portal.support.show", t.id)}
                  className={`flex flex-col gap-2 px-4 py-3.5 transition hover:bg-[#0A1F1C]/[0.02] sm:flex-row sm:items-center sm:justify-between ${
                    t.status === "awaiting_client" ? "bg-[#FBF3E1]/40" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-[#0A1F1C]">{t.subject}</p>
                    <p className="mt-0.5 truncate text-[12px] text-[#0A1F1C]/50">
                      {t.reference} · {t.department} · Updated {formatDateTime(t.last_message_at)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {(t.priority === "high" || t.priority === "urgent") && (
                      <TicketPriorityBadge priority={t.priority} label={t.priority_label} />
                    )}
                    <TicketStatusBadge status={t.status} label={t.status_label} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Pagination paginator={tickets} />
    </>
  );
}

Index.layout = {
  breadcrumbs: [{ title: "Support tickets", href: "/portal/support" }],
};
