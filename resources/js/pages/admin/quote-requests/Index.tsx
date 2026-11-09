import { Head, router } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable from "@/components/responsive-table";
import { FormEvent, useEffect, useState } from "react";
import { route } from "ziggy-js";
import { ChevronDown, Search, Mail, Phone, FileText, Plus, Trash2, Send, Link as LinkIcon, Ban, Check } from "lucide-react";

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

interface InvoiceLine {
  service_id: number;
  name: string;
  amount: number | string;
}

interface InvoiceRow {
  id: number;
  reference: string;
  email: string;
  total: number | string;
  notes: string | null;
  expires_at: string | null;
  sent_at: string | null;
  paid_at: string | null;
  status: string;
  /** sent | paid | cancelled | expired — expiry is computed server-side. */
  display_status: string;
  url: string;
  lines: InvoiceLine[];
}

interface CatalogService {
  id: number;
  name: string;
  price: number | string | null;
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
  invoices?: InvoiceRow[];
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
  /** Active services, for the invoice panel's "add a service" picker. */
  catalog: CatalogService[];
  counts: { pending: number; total: number };
}

function formatNaira(value: number | null): string {
  return value === null ? "Quote after assessment" : `₦${Number(value).toLocaleString()}`;
}

const INVOICE_STYLE: Record<string, string> = {
  sent: "bg-sky-50 text-sky-700",
  paid: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-slate-100 text-slate-500",
  expired: "bg-amber-50 text-amber-700",
};

function naira(value: number | string): string {
  return `₦${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

interface DraftLine {
  service_id: number;
  name: string;
  amount: string;
}

/**
 * Raise a priced invoice for a quote request. Prefilled with the services the
 * sender asked for (and their catalogue price where one exists); staff set
 * the amounts, optionally add other services, and send. The sender gets an
 * email with a link to log in / create an account, pay, and land on My
 * Orders — nothing becomes an order until they start paying.
 */
function InvoiceSection({ row, catalog }: { row: QuoteRequestRow; catalog: CatalogService[] }) {
  const invoices = row.invoices ?? [];
  const open = invoices.find((i) => i.display_status === "sent");

  const initialLines = (): DraftLine[] =>
    row.services.map((s) => ({
      service_id: s.service_id,
      name: s.name,
      amount: s.price !== null && s.price !== undefined ? String(s.price) : "",
    }));

  const [creating, setCreating] = useState(false);
  const [lines, setLines] = useState<DraftLine[]>(initialLines);
  const [notes, setNotes] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [copied, setCopied] = useState<number | null>(null);

  const total = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
  const addable = catalog.filter((c) => !lines.some((l) => l.service_id === c.id));

  function setAmount(serviceId: number, amount: string) {
    setLines((prev) => prev.map((l) => (l.service_id === serviceId ? { ...l, amount } : l)));
  }

  function addService(id: string) {
    const svc = catalog.find((c) => String(c.id) === id);
    if (!svc) return;
    setLines((prev) => [
      ...prev,
      { service_id: svc.id, name: svc.name, amount: svc.price !== null && svc.price !== undefined ? String(svc.price) : "" },
    ]);
  }

  function submit() {
    setErrors([]);

    if (lines.length === 0 || lines.some((l) => !(Number(l.amount) >= 1))) {
      setErrors(["Enter an amount (at least ₦1) for every service on the invoice."]);
      return;
    }

    setSending(true);
    router.post(
      route("admin.quote-requests.invoices.store", row.id),
      {
        lines: lines.map((l) => ({ service_id: l.service_id, amount: Number(l.amount) })),
        notes: notes || null,
        expires_at: expiresAt || null,
      },
      {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => {
          setCreating(false);
          setNotes("");
          setExpiresAt("");
        },
        onError: (errs) => setErrors(Object.values(errs) as string[]),
        onFinish: () => setSending(false),
      }
    );
  }

  function resend(inv: InvoiceRow) {
    router.post(route("admin.quote-invoices.resend", inv.id), {}, { preserveScroll: true, preserveState: true });
  }

  function cancel(inv: InvoiceRow) {
    if (!window.confirm(`Cancel invoice ${inv.reference}? The link will stop working.`)) return;
    router.patch(route("admin.quote-invoices.cancel", inv.id), {}, { preserveScroll: true, preserveState: true });
  }

  async function copyLink(inv: InvoiceRow) {
    try {
      await navigator.clipboard.writeText(inv.url);
      setCopied(inv.id);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      window.prompt("Copy this invoice link:", inv.url);
    }
  }

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-400">
          <FileText className="h-3.5 w-3.5" /> Invoices
        </p>
        {!creating && (
          <button
            type="button"
            onClick={() => {
              setLines(initialLines());
              setErrors([]);
              setCreating(true);
            }}
            disabled={!!open}
            title={open ? `Cancel ${open.reference} before raising another invoice` : undefined}
            className="flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Raise invoice
          </button>
        )}
      </div>

      {invoices.length === 0 && !creating && (
        <p className="mt-2 text-xs text-slate-400">
          No invoice yet. Raise one to send the sender a link where they can sign in or register, pay, and see the order in My Orders.
        </p>
      )}

      {invoices.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100">
          {invoices.map((inv) => (
            <li key={inv.id} className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium text-slate-900">{inv.reference}</span>
                  <span className="text-slate-700">{naira(inv.total)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${INVOICE_STYLE[inv.display_status] ?? "bg-slate-100 text-slate-500"}`}>
                    {inv.display_status}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyLink(inv)}
                    className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    {copied === inv.id ? <Check className="h-3 w-3" /> : <LinkIcon className="h-3 w-3" />}
                    {copied === inv.id ? "Copied" : "Copy link"}
                  </button>
                  {inv.display_status === "sent" && (
                    <>
                      <button
                        type="button"
                        onClick={() => resend(inv)}
                        className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <Send className="h-3 w-3" /> Resend
                      </button>
                      <button
                        type="button"
                        onClick={() => cancel(inv)}
                        className="flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        <Ban className="h-3 w-3" /> Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {inv.lines.map((l) => `${l.name} (${naira(l.amount)})`).join(" · ")}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Sent to {inv.email}
                {inv.sent_at ? ` · ${formatTimestamp(inv.sent_at)}` : ""}
                {inv.expires_at ? ` · valid until ${inv.expires_at.slice(0, 10)}` : ""}
                {inv.paid_at ? ` · paid ${formatTimestamp(inv.paid_at)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <div className="mt-3 space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">
            Will be emailed to <span className="font-medium text-slate-700">{row.email}</span>. They sign in or create an account with that
            address, pay online, and the services appear under My Orders.
          </p>

          <div className="space-y-2">
            {lines.map((line) => (
              <div key={line.service_id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm text-slate-800" title={line.name}>{line.name}</span>
                <div className="relative w-36 shrink-0">
                  <span className="pointer-events-none absolute left-2 top-1.5 text-sm text-slate-400">₦</span>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    inputMode="decimal"
                    value={line.amount}
                    onChange={(e) => setAmount(line.service_id, e.target.value)}
                    placeholder="Amount"
                    aria-label={`Amount for ${line.name}`}
                    className="w-full rounded-md border border-slate-300 py-1.5 pl-6 pr-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setLines((prev) => prev.filter((l) => l.service_id !== line.service_id))}
                  aria-label={`Remove ${line.name}`}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {addable.length > 0 && (
            <select
              value=""
              onChange={(e) => addService(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-600 sm:w-72"
              aria-label="Add another service to the invoice"
            >
              <option value="">+ Add another service…</option>
              {addable.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">Valid until (optional)</label>
              <input
                type="date"
                value={expiresAt}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label className="text-xs font-medium text-slate-500">Note to the client (optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={2000}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
          </div>

          {errors.length > 0 && (
            <ul role="alert" className="space-y-0.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">Total {naira(total)}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                disabled={sending}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 md:text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={sending}
                className="flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 md:text-sm"
              >
                <Send className="h-3.5 w-3.5" /> {sending ? "Sending…" : "Send invoice"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function QuoteRequestRowDetail({ row, catalog }: { row: QuoteRequestRow; catalog: CatalogService[] }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(row.status);
  const [saving, setSaving] = useState(false);

  // Raising an invoice moves a pending request to "contacted" on the server.
  useEffect(() => setStatus(row.status), [row.status]);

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
          {(() => {
            const latest = row.invoices?.[0];
            return latest ? (
              <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${INVOICE_STYLE[latest.display_status] ?? "bg-slate-100 text-slate-500"}`}>
                Invoice {latest.display_status}
              </span>
            ) : null;
          })()}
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
              <InvoiceSection row={row} catalog={catalog} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function QuoteRequestsIndex({ requests, filters, counts, catalog = [] }: Props) {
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
            questions. Open a request and use Raise invoice to price it: the sender is emailed a link
            where they sign in or create an account, pay, and see the order in My Orders.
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
                <QuoteRequestRowDetail key={row.id} row={row} catalog={catalog} />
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
