import { Head, router } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable from "@/components/responsive-table";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import { ChevronDown, Search, Mail, Phone, Calendar } from "lucide-react";

/**
 * "yy-mm-dd h:m:s", matching the quote-requests/domain-name-searches
 * admin pages this one is modeled on — a fixed, sortable-looking
 * format regardless of the admin's browser locale.
 */
function formatTimestamp(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${yy}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Value for a <input type="datetime-local"> from an ISO string, local time. */
function toDatetimeLocalValue(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  assigned: "Assigned",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  assigned: "bg-sky-50 text-sky-700",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-slate-100 text-slate-500",
};

interface NamedRef {
  id: number;
  name: string;
}

interface CallBookingClient {
  id: number;
  user?: { name: string } | null;
}

interface CallBookingAdvisor {
  id: number;
  user?: { name: string } | null;
}

interface CallBookingRow {
  id: number;
  reference: string;
  name: string;
  email: string;
  phone: string | null;
  preferred_date: string | null;
  preferred_time: string | null;
  topic: string | null;
  notes: string | null;
  status: string;
  scheduled_at: string | null;
  client: CallBookingClient | null;
  advisor: CallBookingAdvisor | null;
  assigned_by: NamedRef | null;
  created_at: string;
}

interface PaginatedBookings {
  data: CallBookingRow[];
  links: { url: string | null; label: string; active: boolean }[];
  current_page: number;
  last_page: number;
  total: number;
}

interface Filters {
  status?: string;
  search?: string;
}

interface AdvisorOption {
  id: number;
  name: string | null;
}

interface Props {
  bookings: PaginatedBookings;
  filters: Filters;
  statuses: string[];
  counts: { pending: number; total: number };
  advisors: AdvisorOption[];
}

function CallBookingRowDetail({ row, advisors }: { row: CallBookingRow; advisors: AdvisorOption[] }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(row.status);
  const [advisorId, setAdvisorId] = useState<string>(row.advisor ? String(row.advisor.id) : "");
  const [scheduledAt, setScheduledAt] = useState<string>(toDatetimeLocalValue(row.scheduled_at));
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingAssign, setSavingAssign] = useState(false);

  function saveStatus(next: string) {
    setStatus(next);
    setSavingStatus(true);
    router.patch(
      route("admin.call-bookings.update-status", row.id),
      { status: next },
      { preserveScroll: true, preserveState: true, onFinish: () => setSavingStatus(false) }
    );
  }

  function saveAssignment() {
    setSavingAssign(true);
    router.patch(
      route("admin.call-bookings.assign", row.id),
      {
        advisor_id: advisorId || null,
        scheduled_at: scheduledAt || null,
      },
      {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => {
          if (advisorId) setStatus("assigned");
        },
        onFinish: () => setSavingAssign(false),
      }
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
        <td data-cell="meta" data-label="Preferred" className="px-4 py-2 text-slate-600">
          {row.preferred_date ? (
            <div className="flex items-center gap-1 text-xs">
              <Calendar className="h-3 w-3 text-slate-400" />
              {row.preferred_date}
              {row.preferred_time ? ` · ${row.preferred_time}` : ""}
            </div>
          ) : (
            <span className="text-xs text-slate-400">No preference</span>
          )}
        </td>
        <td data-cell="status" className="px-4 py-2">
          <select
            value={status}
            onChange={(e) => saveStatus(e.target.value)}
            disabled={savingStatus}
            className={`rounded-full border-0 px-2 py-1 text-xs font-medium disabled:opacity-50 ${STATUS_STYLE[status] ?? "bg-slate-100 text-slate-500"}`}
          >
            {Object.keys(STATUS_LABEL).map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </td>
        <td data-cell="meta" data-label="Advisor" className="px-4 py-2 text-slate-600">{row.advisor?.user?.name ?? "Unassigned"}</td>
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                {row.topic && (
                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <p className="text-xs font-medium uppercase text-slate-400">Topic</p>
                    <p className="mt-1 text-sm text-slate-600">{row.topic}</p>
                  </div>
                )}
                {row.notes && (
                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <p className="text-xs font-medium uppercase text-slate-400">Notes</p>
                    <p className="mt-1 text-sm text-slate-600">{row.notes}</p>
                  </div>
                )}
                {row.assigned_by && (
                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <p className="text-xs font-medium uppercase text-slate-400">Assigned by</p>
                    <p className="mt-1 text-sm text-slate-600">{row.assigned_by.name}</p>
                  </div>
                )}
                {!row.topic && !row.notes && !row.assigned_by && (
                  <p className="text-sm text-slate-400">Nothing else submitted with this request.</p>
                )}
              </div>

              <div className="rounded-md border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium uppercase text-slate-400">Assign advisor &amp; time</p>
                <div className="mt-2 space-y-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">Advisor</label>
                    <select
                      value={advisorId}
                      onChange={(e) => setAdvisorId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 py-1.5 px-2 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {advisors.map((a) => (
                        <option key={a.id} value={a.id}>{a.name ?? `Advisor #${a.id}`}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">Confirmed date &amp; time</label>
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="w-full rounded-md border border-slate-300 py-1.5 px-2 text-sm"
                    />
                  </div>
                  <button
                    onClick={saveAssignment}
                    disabled={savingAssign}
                    className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-[12.5px] font-medium text-white md:text-sm disabled:opacity-50"
                  >
                    {savingAssign ? "Saving…" : "Save assignment"}
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function CallBookingsIndex({ bookings, filters, counts, advisors }: Props) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [status, setStatus] = useState(filters.status ?? "");

  const applyFilters = (e: FormEvent) => {
    e.preventDefault();
    router.get(
      route("admin.call-bookings.index"),
      { search: search || undefined, status: status || undefined },
      { preserveState: true, replace: true }
    );
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    router.get(route("admin.call-bookings.index"), {}, { replace: true });
  };

  return (
    <>
      <Head title="Call Bookings" />
      <div className="space-y-4 md:space-y-6 md:p-6">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Call Bookings</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            "Book a call" / "Speak to an advisor" requests submitted from across the marketing site.
            Assign an advisor and confirm a time to turn a request into an appointment.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 md:gap-4">
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Pending</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{counts.pending}</div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Total bookings</div>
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
                <th className="px-4 py-2 text-left font-medium text-slate-500">Preferred</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Status</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Advisor</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Submitted</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.data.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No call bookings match these filters.
                  </td>
                </tr>
              )}
              {bookings.data.map((row) => (
                <CallBookingRowDetail key={row.id} row={row} advisors={advisors as AdvisorOption[]} />
              ))}
            </tbody>
          </ResponsiveTable>
        </div>

        {bookings.last_page > 1 && (
          <div className="flex flex-wrap gap-1">
            {bookings.links.map((link, i) => (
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

CallBookingsIndex.layout = {
  breadcrumbs: [
    { title: "Call bookings", href: "/admin/call-bookings" },
  ],
};
