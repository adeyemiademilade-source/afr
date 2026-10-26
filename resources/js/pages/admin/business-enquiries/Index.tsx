import { Head, router } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable from "@/components/responsive-table";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import { ChevronDown, Search, Mail, Phone, Building2 } from "lucide-react";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";

/**
 * "yy-mm-dd h:m:s", matching the quote-requests/newsletter-subscribers
 * admin pages this one is modeled on — a fixed, sortable-looking format
 * regardless of the admin's browser locale.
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

interface HandledBy {
  id: number;
  name: string;
}

interface EnquiryRow {
  id: number;
  reference: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  company: string | null;
  enquiry_type: string;
  message: string;
  status: string;
  handled_by: HandledBy | null;
  created_at: string;
}

interface PaginatedEnquiries {
  data: EnquiryRow[];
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
  enquiries: PaginatedEnquiries;
  filters: Filters;
  statuses: string[];
  counts: { pending: number; total: number };
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Reference", key: "reference" },
  { label: "Name", key: "name", format: (row) => `${row.first_name} ${row.last_name}`.trim() },
  { label: "Email", key: "email" },
  { label: "Phone", key: "phone", format: (row) => row.phone ?? "—" },
  { label: "Company", key: "company", format: (row) => row.company ?? "—" },
  { label: "Enquiry type", key: "enquiry_type" },
  { label: "Status", key: "status", format: (row) => STATUS_LABEL[row.status] ?? row.status },
  { label: "Handled by", key: "handled_by", format: (row) => row.handled_by?.name ?? "—" },
  { label: "Submitted", key: "created_at", format: (row) => formatTimestamp(row.created_at) },
];

function EnquiryRowDetail({ row }: { row: EnquiryRow }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(row.status);
  const [saving, setSaving] = useState(false);

  function saveStatus(next: string) {
    setStatus(next);
    setSaving(true);
    router.patch(
      route("admin.business-enquiries.update-status", row.id),
      { status: next },
      { preserveScroll: true, preserveState: true, onFinish: () => setSaving(false) }
    );
  }

  return (
    <>
      <tr title={attentionTitle(row)} className={attentionRow(row)}>
        <td data-cell="title" className="px-4 py-2 font-medium text-slate-900">{row.reference}</td>
        <td data-cell="meta" data-label="Enquirer" className="px-4 py-2 text-slate-600">
          <div>{row.first_name} {row.last_name}</div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 md:justify-start">
            <span className="flex items-center gap-1">
              <Mail className="h-3 w-3" /> {row.email}
            </span>
            {row.phone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" /> {row.phone}
              </span>
            )}
            {row.company && (
              <span className="flex items-center gap-1">
                <Building2 className="h-3 w-3" /> {row.company}
              </span>
            )}
          </div>
        </td>
        <td data-cell="meta" data-label="Type" className="px-4 py-2 text-slate-600">{row.enquiry_type}</td>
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
            Message <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </td>
      </tr>
      {open && (
        <tr data-rt-detail>
          <td colSpan={7} className="bg-slate-50 px-4 py-4">
            <div className="rounded-md border border-slate-200 bg-white p-3">
              <p className="text-xs font-medium uppercase text-slate-400">Message</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{row.message}</p>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function BusinessEnquiriesIndex({ enquiries, filters, counts }: Props) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [status, setStatus] = useState(filters.status ?? "");

  const applyFilters = (e: FormEvent) => {
    e.preventDefault();
    router.get(
      route("admin.business-enquiries.index"),
      { search: search || undefined, status: status || undefined },
      { preserveState: true, replace: true }
    );
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    router.get(route("admin.business-enquiries.index"), {}, { replace: true });
  };

  return (
    <>
      <Head title="Business Enquiries" />
      <div className="space-y-4 md:space-y-6 md:p-6">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Business Enquiries</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            General enquiries submitted from the "Tell us about your business" form on the Contact
            page. Open-ended, unlike quote requests or call bookings — staff triage each one and
            track it through to a client record or order the normal way.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 md:gap-4">
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Pending</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{counts.pending}</div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Total enquiries</div>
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
                  placeholder="Name, email, company, or reference"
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
            data={enquiries.data}
            columns={EXPORT_COLUMNS}
            filename="business-enquiries"
            title="Business Enquiries"
          />
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200">
          <ResponsiveTable className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Reference</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Enquirer</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Enquiry type</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Status</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Handled by</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Submitted</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enquiries.data.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No business enquiries match these filters.
                  </td>
                </tr>
              )}
              {enquiries.data.map((row) => (
                <EnquiryRowDetail key={row.id} row={row} />
              ))}
            </tbody>
          </ResponsiveTable>
        </div>

        {enquiries.last_page > 1 && (
          <div className="flex flex-wrap gap-1">
            {enquiries.links.map((link, i) => (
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

BusinessEnquiriesIndex.layout = {
  breadcrumbs: [
    { title: "Business enquiries", href: "/admin/business-enquiries" },
  ],
};
