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
  FileText,
  Search,
  X,
} from "lucide-react";

type CaseStatus = "pending_payment" | "in_progress" | "completed" | "cancelled";
type SlaStatus = "on_track" | "at_risk" | "breached" | null;

type CaseRow = {
  needs_attention?: boolean;
  attention_reason?: string | null;
  key: string;
  kind: "engagement" | "order";
  url: string;
  id: number;
  reference: string;
  client_name: string | null;
  service_name: string | null;
  status: CaseStatus;
  sla_status: SlaStatus;
  documents_required: number;
  documents_uploaded: number;
  created_at: string;
};

// ---------------------------------------------------------------------
// Palette + labels (same as the admin / advisor dashboards)
// ---------------------------------------------------------------------
const STATUS_LABEL: Record<CaseStatus, string> = {
  pending_payment: "Awaiting payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_TONE: Record<CaseStatus, "green" | "gold" | "red" | "gray" | "blue"> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

const SLA_LABEL: Record<string, string> = { on_track: "On track", at_risk: "At risk", breached: "Breached" };
const SLA_TONE: Record<string, "green" | "gold" | "red"> = { on_track: "green", at_risk: "gold", breached: "red" };

type Filter = "all" | CaseStatus;
type Sort = "newest" | "oldest" | "urgency";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "in_progress", label: "In progress" },
  { key: "pending_payment", label: "Awaiting payment" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

function tint(hex: string, alpha: number): string {
  const bigint = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${bigint & 255}, ${alpha})`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

const isClosed = (c: CaseRow) => c.status === "completed" || c.status === "cancelled";

// Mirrors AdvisorCases::listing() — one page of rows plus everything the
// toolbar needs. Search, filter, sort and paging all happen on the server.
type Pagination = { current_page: number; last_page: number; per_page: number; total: number; from: number; to: number };
type Filters = { q: string; status: Filter; sort: Sort };
type Stats = { total: number; in_progress: number; needs_attention: number; completed: number };

const LIST_URL = "/admin/my-cases";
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

function DocsProgress({ uploaded, required }: { uploaded: number; required: number }) {
  const pct = required > 0 ? Math.min(100, Math.round((uploaded / required) * 100)) : 0;
  const complete = required > 0 && uploaded >= required;
  const color = complete ? "#0B6E4F" : "#C9A227";

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-[12px] text-[#0A1F1C]/60">
        <FileText size={12} className="shrink-0" />
        <span className="font-medium text-[#0A1F1C]/75">
          {uploaded} / {required || "—"}
        </span>
        <span className="text-[#0A1F1C]/35">documents</span>
      </div>
      {required > 0 && (
        <div className="mt-1.5 h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-[#0A1F1C]/6">
          <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(4, pct)}%`, background: color }} />
        </div>
      )}
    </div>
  );
}

function CaseBadges({ c }: { c: CaseRow }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {c.sla_status && !isClosed(c) && (
        <StatusBadge label={SLA_LABEL[c.sla_status] ?? c.sla_status} tone={SLA_TONE[c.sla_status] ?? "gray"} />
      )}
      <StatusBadge label={STATUS_LABEL[c.status] ?? c.status} tone={STATUS_TONE[c.status] ?? "gray"} />
    </div>
  );
}

function CaseRowItem({ c }: { c: CaseRow }) {
  return (
    <Link
      href={c.url}
      title={c.attention_reason ?? undefined}
      className={`group block rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 transition hover:border-[#0A1F1C]/20 hover:shadow-sm md:p-4 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.1fr)_auto] lg:items-center lg:gap-5 lg:rounded-xl lg:px-5 lg:py-3.5 ${c.needs_attention ? "border-[#B3401F]/30! hover:border-[#B3401F]/30! shadow-[inset_4px_0_0_#B3401F]" : ""}`}
    >
      {/* Reference + date */}
      <div className="flex items-start justify-between gap-3 lg:block">
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{c.reference}</div>
          <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/40">
            {c.kind === "order" ? "Single order · " : ""}Assigned {formatDate(c.created_at)}
          </div>
        </div>
        {/* Mobile/tablet: arrow sits top-right; desktop has its own at the end of the row */}
        <ChevronRight size={16} className="mt-0.5 shrink-0 text-[#0A1F1C]/25 transition group-hover:text-[#0A1F1C]/50 lg:hidden" />
      </div>

      {/* Client + service */}
      <div className="mt-2.5 min-w-0 lg:mt-0">
        <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{c.client_name ?? "—"}</div>
        <div className="truncate text-[12px] text-[#0A1F1C]/50">{c.service_name ?? "—"}</div>
      </div>

      {/* Documents */}
      <div className="mt-3 lg:mt-0">
        <DocsProgress uploaded={c.documents_uploaded} required={c.documents_required} />
      </div>

      {/* Badges */}
      <div className="mt-3 lg:mt-0">
        <CaseBadges c={c} />
      </div>

      <ChevronRight size={16} className="hidden shrink-0 text-[#0A1F1C]/25 transition group-hover:text-[#0A1F1C]/50 lg:block" />
    </Link>
  );
}

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------
// Advisor's own case queue. Only ever shows cases admin assigned
// (Engagement.advisor_id set via ClientController::assignAdvisor /
// EngagementController::assignAdvisor) — no way to browse or claim one.
// Search / filter / sort / paging are done by AdvisorCaseController::index()
// (AdvisorCases::listing) and kept in the URL, so a page of results can be
// bookmarked and the back button works.
export default function AdvisorCases({
  cases = [],
  pagination = { current_page: 1, last_page: 1, per_page: 15, total: 0, from: 0, to: 0 },
  filters = { q: "", status: "all", sort: "newest" },
  counts = { all: 0 },
  stats: serverStats = { total: 0, in_progress: 0, needs_attention: 0, completed: 0 },
}: {
  cases?: CaseRow[];
  pagination?: Pagination;
  filters?: Filters;
  counts?: Record<string, number>;
  stats?: Stats;
}) {
  const [query, setQuery] = useState(filters.q);

  const stats = {
    total: serverStats.total,
    inProgress: serverStats.in_progress,
    needsAttention: serverStats.needs_attention,
    completed: serverStats.completed,
  };

  // Visit the list with $next merged over the current filters. Defaults are
  // left out of the URL to keep it clean; changing anything but the page
  // goes back to page 1.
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
      <Head title="My Cases" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Cases</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Cases admin has assigned to you. Open one to update its status, review documents, and resolve it.
        </p>
      </div>

      {/* Summary */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <StatCard icon={Briefcase} label="Assigned" value={stats.total} accent="#373461" />
        <StatCard icon={Clock} label="In progress" value={stats.inProgress} accent="#1D4ED8" />
        <StatCard icon={AlertTriangle} label="Needs attention" value={stats.needsAttention} accent="#C9A227" />
        <StatCard icon={CheckCircle2} label="Resolved" value={stats.completed} accent="#0B6E4F" />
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
            aria-label="Sort cases"
            className="h-10 w-full rounded-xl border border-[#0A1F1C]/10 bg-white px-3 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]/50 sm:w-auto"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="urgency">Most urgent first</option>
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
          <div className="mt-3 text-[13.5px] font-semibold text-[#0A1F1C]">No cases assigned yet</div>
          <div className="mx-auto mt-1 max-w-sm text-[12px] leading-snug text-[#0A1F1C]/45 md:text-[12.5px]">
            Cases show up here as soon as admin assigns them to you.
          </div>
        </div>
      ) : cases.length === 0 ? (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-10 text-center md:py-12">
          <div className="text-[13.5px] font-semibold text-[#0A1F1C]">No cases match</div>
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
          <div className="mb-2 hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.1fr)_auto] gap-5 px-5 text-[10.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/35 lg:grid">
            <span>Case</span>
            <span>Client / service</span>
            <span>Documents</span>
            <span>Status</span>
            <span className="w-4" />
          </div>

          <div className="space-y-2.5 lg:space-y-2">
            {cases.map((c) => (
              <CaseRowItem key={c.key} c={c} />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 text-[11.5px] text-[#0A1F1C]/45">
            <span>
              Showing {pagination.from}–{pagination.to} of {pagination.total} case{pagination.total === 1 ? "" : "s"}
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

AdvisorCases.layout = {
  breadcrumbs: [{ title: "My cases", href: "/admin/my-cases" }],
};