import { Head, Link, router } from "@inertiajs/react";
import React, { useEffect, useRef, useState } from "react";
import StatusBadge from "@/components/admin/status-badge";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Search,
  X,
} from "lucide-react";

type JobStatus = "pending" | "in_progress" | "completed" | "on_hold";
type InvoiceStatus = "draft" | "submitted" | "approved" | "returned";
type Action = "respond" | "invoice_returned" | "confirm_payment" | "invoice_needed" | "not_started" | null;

type JobRow = {
  needs_attention?: boolean;
  attention_reason?: string | null;
  key: string;
  id: number;
  url: string;
  reference: string;
  type_label: string;
  client_name: string | null;
  service_name: string | null;
  status: JobStatus;
  invoice_status: InvoiceStatus;
  quoted_amount: number | null;
  amount_paid: number;
  outstanding: number | null;
  payments_to_confirm: number;
  action: Action;
  created_at: string;
};

// ---------------------------------------------------------------------
// Palette + labels (same as the vendor / advisor dashboards)
// ---------------------------------------------------------------------
type Tone = "green" | "gold" | "red" | "gray" | "blue";

const STATUS_LABEL: Record<JobStatus, string> = {
  pending: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  on_hold: "On hold",
};
const STATUS_TONE: Record<JobStatus, Tone> = { pending: "gray", in_progress: "blue", completed: "green", on_hold: "red" };

const INVOICE_LABEL: Record<InvoiceStatus, string> = {
  draft: "No invoice yet",
  submitted: "In review",
  approved: "Approved",
  returned: "Returned",
};
const INVOICE_TONE: Record<InvoiceStatus, Tone> = { draft: "gray", submitted: "gold", approved: "green", returned: "red" };

const ACTION_LABEL: Record<string, string> = {
  respond: "Accept or decline",
  invoice_returned: "Invoice returned",
  confirm_payment: "Confirm payment",
  invoice_needed: "Invoice needed",
  not_started: "New job",
};
const ACTION_TONE: Record<string, Tone> = {
  respond: "red",
  invoice_returned: "red",
  confirm_payment: "gold",
  invoice_needed: "gold",
  not_started: "blue",
};

type Filter = "all" | JobStatus;
type Sort = "newest" | "oldest" | "action";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Not started" },
  { key: "in_progress", label: "In progress" },
  { key: "on_hold", label: "On hold" },
  { key: "completed", label: "Completed" },
];

function tint(hex: string, alpha: number): string {
  const bigint = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${bigint & 255}, ${alpha})`;
}

function money(value: number | null | undefined): string {
  return `₦${Number(value ?? 0).toLocaleString()}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// Mirrors App\Support\VendorJobs::listing() — one page of rows plus everything
// the toolbar needs. Search, filter, sort and paging all happen on the server.
type Pagination = { current_page: number; last_page: number; per_page: number; total: number; from: number; to: number };
type Filters = { q: string; status: Filter; sort: Sort };
type Stats = { total: number; in_progress: number; needs_attention: number; completed: number; to_respond?: number };

const LIST_URL = "/admin/my-jobs";
const SEARCH_DELAY_MS = 300;

// ---------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------
function StatCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
      <div className="flex items-center gap-2.5 md:gap-3">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl md:h-9 md:w-9"
          style={{ background: tint(accent, 0.12) }}
        >
          <Icon size={16} style={{ color: accent }} />
        </span>
        <div className="min-w-0">
          <div className="text-lg font-semibold leading-none text-[#0A1F1C] md:text-[22px]">{value}</div>
          <div className="mt-1 truncate text-[11px] text-[#0A1F1C]/45 md:text-[12px]">{label}</div>
        </div>
      </div>
      <div
        className="-mx-3 -mb-3 mt-3 h-1 md:-mx-4 md:-mb-4"
        style={{ background: `linear-gradient(90deg, ${accent}, ${tint(accent, 0.15)})` }}
      />
    </div>
  );
}

function InvoiceCell({ j }: { j: JobRow }) {
  const hasAmount = j.quoted_amount !== null && j.invoice_status !== "draft";
  const pct =
    j.invoice_status === "approved" && j.quoted_amount
      ? Math.min(100, Math.round((j.amount_paid / j.quoted_amount) * 100))
      : 0;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge label={INVOICE_LABEL[j.invoice_status] ?? j.invoice_status} tone={INVOICE_TONE[j.invoice_status] ?? "gray"} />
        {hasAmount && <span className="text-[12px] font-medium text-[#0A1F1C]/70">{money(j.quoted_amount)}</span>}
      </div>
      {j.invoice_status === "approved" && (
        <>
          <div className="mt-1.5 h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-[#0A1F1C]/6">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${Math.max(4, pct)}%`, background: pct >= 100 ? "#0B6E4F" : "#C9A227" }}
            />
          </div>
          <div className="mt-1 text-[11px] text-[#0A1F1C]/40">
            {money(j.amount_paid)} paid{j.outstanding ? ` · ${money(j.outstanding)} to go` : ""}
          </div>
        </>
      )}
    </div>
  );
}

function JobBadges({ j }: { j: JobRow }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {j.action && <StatusBadge label={ACTION_LABEL[j.action]} tone={ACTION_TONE[j.action]} />}
      <StatusBadge label={STATUS_LABEL[j.status] ?? j.status} tone={STATUS_TONE[j.status] ?? "gray"} />
    </div>
  );
}

function JobRowItem({ j }: { j: JobRow }) {
  return (
    <Link
      href={j.url}
      title={j.attention_reason ?? undefined}
      className={`group block rounded-2xl border ${j.action === "respond" ? "border-[#C9A227] ring-1 ring-[#C9A227]/40" : "border-[#0A1F1C]/8"} bg-white p-3.5 transition hover:border-[#0A1F1C]/20 hover:shadow-sm md:p-4 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_auto] lg:items-center lg:gap-5 lg:rounded-xl lg:px-5 lg:py-3.5 ${j.needs_attention ? "border-[#B3401F]/30! hover:border-[#B3401F]/30! shadow-[inset_4px_0_0_#B3401F]" : ""}`}
    >
      {/* Reference + date */}
      <div className="flex items-start justify-between gap-3 lg:block">
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{j.reference}</div>
          <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/40">
            {j.type_label} · Assigned {formatDate(j.created_at)}
          </div>
        </div>
        <ChevronRight size={16} className="mt-0.5 shrink-0 text-[#0A1F1C]/25 transition group-hover:text-[#0A1F1C]/50 lg:hidden" />
      </div>

      {/* Client + service */}
      <div className="mt-2.5 min-w-0 lg:mt-0">
        <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{j.client_name ?? "—"}</div>
        <div className="truncate text-[12px] text-[#0A1F1C]/50">{j.service_name ?? "—"}</div>
      </div>

      {/* Invoice */}
      <div className="mt-3 lg:mt-0">
        <InvoiceCell j={j} />
      </div>

      {/* Badges */}
      <div className="mt-3 lg:mt-0">
        <JobBadges j={j} />
      </div>

      <ChevronRight size={16} className="hidden shrink-0 text-[#0A1F1C]/25 transition group-hover:text-[#0A1F1C]/50 lg:block" />
    </Link>
  );
}

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------
// Vendor's own work queue. Only ever shows jobs admin/staff assigned to
// them (VendorJobController::index -> VendorJobs::listing). Status updates,
// files, reports and the invoice live on each job's detail page. Search /
// filter / sort / paging are kept in the URL so a page of results can be
// bookmarked and the back button works.
export default function VendorJobs({
  jobs = [],
  pagination = { current_page: 1, last_page: 1, per_page: 15, total: 0, from: 0, to: 0 },
  filters = { q: "", status: "all", sort: "newest" },
  counts = { all: 0 },
  stats = { total: 0, in_progress: 0, needs_attention: 0, completed: 0, to_respond: 0 },
}: {
  jobs?: JobRow[];
  pagination?: Pagination;
  filters?: Filters;
  counts?: Record<string, number>;
  stats?: Stats;
}) {
  const [query, setQuery] = useState(filters.q);

  // Visit the list with $next merged over the current filters. Defaults are
  // left out of the URL; changing anything but the page goes back to page 1.
  function visit(next: Partial<{ q: string; status: Filter; sort: Sort; page: number }>) {
    const merged = { q: filters.q, status: filters.status, sort: filters.sort, page: 1, ...next };
    const params: Record<string, string | number> = {};
    if (merged.q) params.q = merged.q;
    if (merged.status !== "all") params.status = merged.status;
    if (merged.sort !== "newest") params.sort = merged.sort;
    if (merged.page > 1) params.page = merged.page;

    router.get(LIST_URL, params, { preserveState: true, preserveScroll: true, replace: true });
  }

  // Typing in the search box waits for a pause before asking the server.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (query.trim() === filters.q) return;

    const timer = setTimeout(() => visit({ q: query.trim() }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const filter = filters.status;
  const filtering = filters.q !== "" || filter !== "all";

  return (
    <>
      <Head title="My Jobs" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Jobs</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Work assigned to you. Open a job to update its status, upload files, write a report and submit your invoice.
        </p>
      </div>

      {/* Jobs waiting for the vendor's accept / decline */}
      {(stats.to_respond ?? 0) > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#C9A227] bg-[#FBF3E1] p-3.5 text-[#8A6D1D] md:mb-5 md:p-4">
          <div>
            <div className="text-[14px] font-semibold">
              {stats.to_respond === 1 ? "1 job is waiting for your response" : `${stats.to_respond} jobs are waiting for your response`}
            </div>
            <p className="mt-0.5 text-[12.5px]">Open each one marked “Accept or decline” and choose Accept or Decline. You can't start work until you accept.</p>
          </div>
          {filter !== "all" || filters.sort !== "action" ? (
            <button
              onClick={() => visit({ status: "all", sort: "action" })}
              className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
            >
              Show them first
            </button>
          ) : null}
        </div>
      )}

      {/* Summary */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <StatCard icon={Briefcase} label="Assigned" value={stats.total} accent="#373461" />
        <StatCard icon={Clock} label="In progress" value={stats.in_progress} accent="#1D4ED8" />
        <StatCard icon={AlertTriangle} label="Needs attention" value={stats.needs_attention} accent="#C9A227" />
        <StatCard icon={CheckCircle2} label="Completed" value={stats.completed} accent="#0B6E4F" />
      </div>

      {/* Toolbar */}
      <div className="mb-3 space-y-2.5 md:mb-4 md:space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#0A1F1C]/35" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reference, client or service"
              className="h-10 w-full rounded-xl border border-[#0A1F1C]/10 bg-white pl-9 pr-9 text-[13px] text-[#0A1F1C] outline-none transition placeholder:text-[#0A1F1C]/35 focus:border-[#373461]/50"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]/70"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={filters.sort}
            onChange={(e) => visit({ sort: e.target.value as Sort })}
            aria-label="Sort jobs"
            className="h-10 w-full rounded-xl border border-[#0A1F1C]/10 bg-white px-3 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]/50 sm:w-auto"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="action">Needs action first</option>
          </select>
        </div>

        {/* Filter pills — scroll sideways on narrow screens instead of wrapping into a wall */}
        <div className="-mx-3.5 overflow-x-auto px-3.5 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max gap-1.5 md:w-auto md:flex-wrap">
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => visit({ status: f.key })}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
                    active
                      ? "border-[#373461] bg-[#373461] text-white"
                      : "border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/65 hover:border-[#0A1F1C]/25"
                  }`}
                >
                  {f.label}
                  <span
                    className={`rounded-full px-1.5 text-[10.5px] font-semibold ${
                      active ? "bg-white/20 text-white" : "bg-[#0A1F1C]/6 text-[#0A1F1C]/50"
                    }`}
                  >
                    {counts[f.key] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* List */}
      {(counts.all ?? 0) === 0 ? (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-10 text-center md:py-14">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: tint("#373461", 0.1) }}>
            <Briefcase size={20} style={{ color: "#373461" }} />
          </span>
          <div className="mt-3 text-[13.5px] font-semibold text-[#0A1F1C]">No jobs assigned yet</div>
          <div className="mx-auto mt-1 max-w-sm text-[12px] leading-snug text-[#0A1F1C]/45 md:text-[12.5px]">
            Jobs show up here as soon as admin assigns them to you.
          </div>
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-10 text-center md:py-12">
          <div className="text-[13.5px] font-semibold text-[#0A1F1C]">No jobs match</div>
          <div className="mt-1 text-[12px] text-[#0A1F1C]/45 md:text-[12.5px]">Try a different search or filter.</div>
          {filtering && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                visit({ q: "", status: "all" });
              }}
              className="mt-3 rounded-full border border-[#373461] px-4 py-1.5 text-[12px] font-semibold text-[#373461] transition hover:bg-[#373461] hover:text-white"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Column headers — desktop table feel only */}
          <div className="mb-2 hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_auto] gap-5 px-5 text-[10.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/35 lg:grid">
            <span>Job</span>
            <span>Client / service</span>
            <span>Invoice</span>
            <span>Status</span>
            <span className="w-4" />
          </div>

          <div className="space-y-2.5 lg:space-y-2">
            {jobs.map((j) => (
              <JobRowItem key={j.key} j={j} />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 text-[11.5px] text-[#0A1F1C]/45">
            <span>
              Showing {pagination.from}–{pagination.to} of {pagination.total} job{pagination.total === 1 ? "" : "s"}
            </span>

            {pagination.last_page > 1 && (
              <nav className="flex items-center gap-1.5" aria-label="Pagination">
                <button
                  type="button"
                  onClick={() => visit({ page: pagination.current_page - 1 })}
                  disabled={pagination.current_page <= 1}
                  aria-label="Previous page"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/70 transition hover:border-[#0A1F1C]/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="min-w-[68px] text-center text-[12px] font-medium text-[#0A1F1C]/70">
                  Page {pagination.current_page} of {pagination.last_page}
                </span>
                <button
                  type="button"
                  onClick={() => visit({ page: pagination.current_page + 1 })}
                  disabled={pagination.current_page >= pagination.last_page}
                  aria-label="Next page"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/70 transition hover:border-[#0A1F1C]/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={15} />
                </button>
              </nav>
            )}
          </div>
        </>
      )}
    </>
  );
}

VendorJobs.layout = {
  breadcrumbs: [{ title: "My jobs", href: "/admin/my-jobs" }],
};
