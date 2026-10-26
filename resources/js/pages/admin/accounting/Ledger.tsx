import { Head, router } from "@inertiajs/react";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { route } from "ziggy-js";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";
import ResponsiveTable from "@/components/responsive-table";
import { DateRangeFilter, StatCard, TYPE_LABEL, TYPE_TONE, methodLabel, naira } from "@/components/admin/accounting/shared";

type Filters = { from: string; to: string; type: string; q: string };

export default function Ledger({ entries, totals, filters }: { entries: any; totals: { in: number; out: number }; filters: Filters }) {
  const [q, setQ] = useState(filters.q);

  // Keep the box in step when the page is revisited with different filters.
  useEffect(() => setQ(filters.q), [filters.q]);

  function apply(next: Partial<Filters>) {
    const merged = { ...filters, ...next };
    const query = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== ""));
    router.get(route("admin.accounting.ledger"), query, { preserveState: true, preserveScroll: true, replace: true });
  }

  const exportQuery = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ""));
  const net = totals.in - totals.out;
  const input =
    "rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

  return (
    <>
      <Head title="Ledger" />

      <div className="mb-3 flex flex-wrap items-end justify-between gap-3 md:mb-5">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Ledger</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Every naira in and out, newest first. Payments and vendor payouts are managed from their own pages.
          </p>
        </div>
        <DateRangeFilter routeName="admin.accounting.ledger" filters={filters} />
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3">
        <StatCard label="Money in" value={naira(totals.in)} />
        <StatCard label="Money out" value={naira(totals.out)} />
        <StatCard label="Net" value={naira(net)} tone={net > 0 ? "good" : net < 0 ? "bad" : "default"} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select value={filters.type} onChange={(e) => apply({ type: e.target.value })} className={input} aria-label="Type">
          <option value="">All types</option>
          {Object.entries(TYPE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <form
          onSubmit={(e) => { e.preventDefault(); apply({ q: q.trim() }); }}
          className="min-w-[10rem] flex-1 md:max-w-xs"
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => q.trim() !== filters.q && apply({ q: q.trim() })}
            placeholder="Search reference, client, vendor…"
            className={`${input} w-full`}
          />
        </form>
        <a
          href={route("admin.accounting.ledger.export", exportQuery)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C] hover:bg-[#0A1F1C]/[0.03] md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Download className="h-4 w-4" /> Export CSV
        </a>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Entry</th>
              <th className="px-4 py-3">Party</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3 text-right">In</th>
              <th className="px-4 py-3 text-right">Out</th>
              <th className="px-4 py-3">Type</th>
            </tr>
          </thead>
          <tbody>
            {entries.data.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[13px] text-[#0A1F1C]/45">Nothing matches these filters.</td>
              </tr>
            )}
            {entries.data.map((e: any) => (
              <tr key={`${e.source}-${e.source_id}-${e.type}`} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="meta" data-label="Date" className="whitespace-nowrap px-4 py-3 text-[#0A1F1C]/70">{e.date}</td>
                <td data-cell="title" className="px-4 py-3">
                  <div className="font-medium">{e.reference}</div>
                  <div className="text-[12px] text-[#0A1F1C]/55">{e.description}</div>
                  {e.href && (
                    <a href={e.href} className="text-[12px] font-medium text-[#373461] hover:underline">
                      View searches
                    </a>
                  )}
                </td>
                <td data-cell="meta" data-label="Party" className="px-4 py-3">{e.party || "—"}</td>
                <td data-cell="meta" data-label="Method" className="px-4 py-3 capitalize">{methodLabel(e.method)}</td>
                <td data-cell="meta" data-label="In" className="whitespace-nowrap px-4 py-3 text-right font-medium text-[#2D6A4F]">
                  {e.direction === "in" ? naira(e.amount) : ""}
                </td>
                <td data-cell="meta" data-label="Out" className="whitespace-nowrap px-4 py-3 text-right font-medium">
                  {e.direction === "out" ? naira(e.amount) : ""}
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    <StatusBadge label={TYPE_LABEL[e.type]} tone={TYPE_TONE[e.type]} />
                    {e.flag === "disputed" && <StatusBadge label="Disputed" tone="red" />}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={entries} />
    </>
  );
}

Ledger.layout = {
  breadcrumbs: [
    { title: "Accounting", href: "/admin/accounting" },
    { title: "Ledger", href: "/admin/accounting/ledger" },
  ],
};
