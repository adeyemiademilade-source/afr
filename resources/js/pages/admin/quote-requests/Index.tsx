import { Head, router } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable from "@/components/responsive-table";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import { ChevronDown, Search, Mail, Phone } from "lucide-react";

/**
 * "yy-mm-dd h:m:s", matching the domain-name-searches admin page this
 * one is modeled on — a fixed, sortable-looking format regardless of
 * the admin's browser locale.
 */
function formatTimestamp(value: string): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${yy}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  contacted: "Contacted",
  converted: "Converted",
  closed: "Closed",
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  contacted: "bg-sky-50 text-sky-700",
  converted: "bg-emerald-50 text-emerald-700",
  closed: "bg-slate-100 text-slate-500",
};

interface ServiceLine {
  service_id: number;
  name: string;
  price: number | null;
  answers: Record<string, string>;
}

interface HandledBy {
  id: number;
  name: string;
}

interface QuoteRequestClient {
  id: number;
  user?: { name: string } | null;
}

interface QuoteRequestRow {
  id: number;
  reference: string;
  name: string;
  email: string;
  phone: string | null;
  services: ServiceLine[];
  notes: string | null;
  status: string;
  client: QuoteRequestClient | null;
  handled_by: HandledBy | null;
  created_at: string;
}

interface PaginatedRequests {
  data: QuoteRequestRow[];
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
  requests: PaginatedRequests;
  filters: Filters;
  statuses: string[];
  counts: { pending: number; total: number };
}

function formatNaira(value: number | null): string {
  return value === null ? "Quote after assessment" : `₦${Number(value).toLocaleString()}`;
}

function QuoteRequestRowDetail({ row }: { row: QuoteRequestRow }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(row.status);
  const [saving, setSaving] = useState(false);

  function saveStatus(next: string) {
    setStatus(next);
    setSaving(true);
    router.patch(
      route("admin.quote-requests.update-status", row.id),
      { status: next },
      { preserveScroll: true, preserveState: true, onFinish: () => setSaving(false) }
    );
  }

  return (
    <>
      <tr title={attentionTitle(row)} className={attentionRow(row)}>
        <td data-cell="title" className="px-4 py-2 font-medium text-slate-900">{row.reference}</td>
        <td data-cell="meta" data-label="Requester" className="px-4 py-2 text-slate-600">
          <div>{row.client?.user?.name ?? row.name}</div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <Mail className="h-3 w-3" /> {row.email}
            </span>
            {row.phone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" /> {row.phone}
              </span>
            )}
          </div>
        </td>
        <td data-cell="meta" data-label="Services" className="px-4 py-2 text-slate-600">
          {row.services.length} service{row.services.length !== 1 ? "s" : ""}
        </td>
        <td data-cell="status" className="px-4 py-2">
          <select
            value={status}
            onChange={(e) => saveStatus(e.target.value)}
            disabled={saving}
            className={`rounded-full border-0 px-2 py-1 text-xs font-medium disabled:opacity-50 ${STATUS_STYLE[status] ?? "bg-slate-100 text-slate-500"}`}
          >
            {Object.keys(STATUS_LABEL).map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </td>
        <td data-cell="meta" data-label="Handled by" className="px-4 py-2 text-slate-600">{row.handled_by?.name ?? "—"}</td>
        <td data-cell="meta" data-label="Submitted" className="px-4 py-2 text-slate-400">{formatTimestamp(row.created_at)}</td>
        <td data-cell="actions" className="px-4 py-2">
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            Details <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </td>
      </tr>
      {open && (
        <tr data-rt-detail>
          <td colSpan={7} className="bg-slate-50 px-4 py-4">
            <div className="space-y-3">
              {row.services.map((line) => (
                <div key={line.service_id} className="rounded-md border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-900">{line.name}</p>
                    <p className="text-xs text-slate-400">{formatNaira(line.price)}</p>
                  </div>
                  {Object.keys(line.answers ?? {}).length > 0 && (
                    <dl className="mt-2 space-y-1">
                      {Object.entries(line.answers).map(([key, value]) => (
                        value ? (
                          <div key={key} className="flex gap-2 text-xs">
                            <dt className="text-slate-400">{key}:</dt>
                            <dd className="text-slate-600">{value}</dd>
                          </div>
                        ) : null
                      ))}
                    </dl>
                  )}
                </div>
              ))}
              {row.notes && (
                <div className="rounded-md border border-slate-200 bg-white p-3">
                  <p className="text-xs font-medium uppercase text-slate-400">Notes</p>
                  <p className="mt-1 text-sm text-slate-600">{row.notes}</p>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function QuoteRequestsIndex({ requests, filters, counts }: Props) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [status, setStatus] = useState(filters.status ?? "");

  const applyFilters = (e: FormEvent) => {
    e.preventDefault();
    router.get(
      route("admin.quote-requests.index"),
      { search: search || undefined, status: status || undefined },
      { preserveState: true, replace: true }
    );
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    router.get(route("admin.quote-requests.index"), {}, { replace: true });
  };

  return (
    <>
      <Head title="Quote Requests" />
      <div className="space-y-4 md:space-y-6 md:p-6">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Quote Requests</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Custom-quote requests submitted from the Services marketplace on /packages — one or more
            services a client is interested in, plus whatever they filled in for each one's intake
            questions. Placing the real order still happens the normal way, one service at a time.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 md:gap-4">
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Pending</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{counts.pending}</div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Total requests</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{counts.total}</div>
          </div>
        </div>

        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 p-3 md:gap-3 md:p-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email, or reference"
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

        <div className="overflow-hidden rounded-lg border border-slate-200">
          <ResponsiveTable className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Reference</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Requester</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Services</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Status</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Handled by</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Submitted</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.data.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No quote requests match these filters.
                  </td>
                </tr>
              )}
              {requests.data.map((row) => (
                <QuoteRequestRowDetail key={row.id} row={row} />
              ))}
            </tbody>
          </ResponsiveTable>
        </div>

        {requests.last_page > 1 && (
          <div className="flex flex-wrap gap-1">
            {requests.links.map((link, i) => (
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

QuoteRequestsIndex.layout = {
  breadcrumbs: [
    { title: "Quote requests", href: "/admin/quote-requests" },
  ],
};
