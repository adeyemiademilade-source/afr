import { Head, router } from "@inertiajs/react";
import ResponsiveTable from "@/components/responsive-table";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import { Search, Mail } from "lucide-react";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";

/**
 * "yy-mm-dd h:m:s", matching the quote-requests/call-bookings admin
 * pages this one is modeled on — a fixed, sortable-looking format
 * regardless of the admin's browser locale.
 */
function formatTimestamp(value: string): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${yy}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  unsubscribed: "Unsubscribed",
};

const STATUS_STYLE: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700",
  unsubscribed: "bg-slate-100 text-slate-500",
};

interface SubscriberRow {
  id: number;
  email: string;
  status: string;
  source: string | null;
  unsubscribed_at: string | null;
  created_at: string;
}

interface PaginatedSubscribers {
  data: SubscriberRow[];
  links: { url: string | null; label: string; active: boolean }[];
  current_page: number;
  last_page: number;
  total: number;
}

interface Filters {
  status?: string;
  search?: string;
}

interface Props {
  subscribers: PaginatedSubscribers;
  filters: Filters;
  counts: { active: number; total: number };
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Email", key: "email" },
  { label: "Status", key: "status", format: (row) => STATUS_LABEL[row.status] ?? row.status },
  { label: "Source", key: "source", format: (row) => row.source ?? "—" },
  { label: "Subscribed", key: "created_at", format: (row) => formatTimestamp(row.created_at) },
];

function SubscriberRowLine({ row }: { row: SubscriberRow }) {
  const [status, setStatus] = useState(row.status);
  const [saving, setSaving] = useState(false);

  function toggleStatus() {
    const next = status === "active" ? "unsubscribed" : "active";
    setStatus(next);
    setSaving(true);
    router.patch(
      route("admin.newsletter-subscribers.update-status", row.id),
      { status: next },
      { preserveScroll: true, preserveState: true, onFinish: () => setSaving(false) }
    );
  }

  return (
    <tr>
      <td data-cell="title" className="px-4 py-2 font-medium text-slate-900">
        <span className="flex items-center gap-1.5">
          <Mail className="h-3.5 w-3.5 text-slate-400" /> {row.email}
        </span>
      </td>
      <td data-cell="meta" data-label="Source" className="px-4 py-2 text-slate-600">{row.source ?? "—"}</td>
      <td data-cell="status" className="px-4 py-2">
        <span className={`rounded-full px-2 py-1 text-xs font-medium ${STATUS_STYLE[status] ?? "bg-slate-100 text-slate-500"}`}>
          {STATUS_LABEL[status] ?? status}
        </span>
      </td>
      <td data-cell="meta" data-label="Subscribed" className="px-4 py-2 text-slate-400">{formatTimestamp(row.created_at)}</td>
      <td data-cell="actions" className="px-4 py-2">
        <button
          onClick={toggleStatus}
          disabled={saving}
          className="text-xs font-medium text-slate-500 hover:text-slate-900 disabled:opacity-50"
        >
          {status === "active" ? "Unsubscribe" : "Resubscribe"}
        </button>
      </td>
    </tr>
  );
}

export default function NewsletterSubscribersIndex({ subscribers, filters, counts }: Props) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [status, setStatus] = useState(filters.status ?? "");

  const applyFilters = (e: FormEvent) => {
    e.preventDefault();
    router.get(
      route("admin.newsletter-subscribers.index"),
      { search: search || undefined, status: status || undefined },
      { preserveState: true, replace: true }
    );
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    router.get(route("admin.newsletter-subscribers.index"), {}, { replace: true });
  };

  return (
    <>
      <Head title="Newsletter Subscribers" />
      <div className="space-y-4 md:space-y-6 md:p-6">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Newsletter Subscribers</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Email signups from the "Get business tips in your inbox" card on the site footer. Just a
            mailing-list flag — no client record or order is created here.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 md:gap-4">
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Active</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{counts.active}</div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Total subscribers</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{counts.total}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 p-3 md:gap-3 md:p-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">Search</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Email"
                  className="w-full md:w-64 rounded-md border border-slate-300 py-1.5 pl-8 pr-2 text-[12.5px] md:text-sm"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="rounded-md border border-slate-300 py-1.5 px-2 text-sm"
              >
                <option value="">All</option>
                {Object.keys(STATUS_LABEL).map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="rounded-md bg-slate-900 px-3 py-1.5 text-[12.5px] font-medium text-white md:text-sm">
                Apply
              </button>
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-[12.5px] font-medium text-slate-600 md:text-sm"
              >
                Clear
              </button>
            </div>
          </form>

          <ExportControls
            data={subscribers.data}
            columns={EXPORT_COLUMNS}
            filename="newsletter-subscribers"
            title="Newsletter Subscribers"
          />
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200">
          <ResponsiveTable className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Email</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Source</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Status</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Subscribed</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subscribers.data.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No subscribers match these filters.
                  </td>
                </tr>
              )}
              {subscribers.data.map((row) => (
                <SubscriberRowLine key={row.id} row={row} />
              ))}
            </tbody>
          </ResponsiveTable>
        </div>

        {subscribers.last_page > 1 && (
          <div className="flex flex-wrap gap-1">
            {subscribers.links.map((link, i) => (
              <button
                key={i}
                disabled={!link.url}
                onClick={() => link.url && router.get(link.url, {}, { preserveState: true })}
                className={`rounded-md px-3 py-1.5 text-sm ${
                  link.active
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 text-slate-600 disabled:opacity-40"
                }`}
                // eslint-disable-next-line react/no-danger
                dangerouslySetInnerHTML={{ __html: link.label }}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

NewsletterSubscribersIndex.layout = {
  breadcrumbs: [
    { title: "Newsletter subscribers", href: "/admin/newsletter-subscribers" },
  ],
};
