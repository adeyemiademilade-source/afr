import { Head, router } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import CacNameSearchSettings, {
  ProviderStat,
  Reconciliation,
  SettingsTab,
  Wallet,
  WalletEntry,
} from "@/components/admin/cac-name-search-settings";
import { naira, providerLabel } from "@/lib/cac-name-search";

import { route } from "ziggy-js";
import { CheckCircle2, Eye, Filter, Search, Settings, Trash2, Wallet as WalletIcon, XCircle } from "lucide-react";

interface SearchUser {
  id: number;
  name: string;
}

interface CacNameSearch {
  id: number;
  name: string;
  entity_type: string;
  available: boolean | null;
  similar: string[] | null;
  api_response: { status: number; body: unknown } | null;
  cost: number | null;
  succeeded: boolean;
  provider: string | null;
  ip_address: string | null;
  user: SearchUser | null;
  created_at: string;
}

interface Paginated<T> {
  data: T[];
  from: number | null;
  to: number | null;
  total: number;
  last_page: number;
  links: { url: string | null; label: string; active: boolean }[];
}

interface Analytics {
  total: number;
  available: number;
  taken: number;
  failed: number;
  unique_searchers: number;
  top_entity_type: string | null;
  active_provider: string;
  total_cost: number;
  call_prices: Partial<Record<string, number>>;
  by_provider: ProviderStat[];
}

interface Filters {
  search?: string;
  entity_type?: string;
  status?: string;
  provider?: string;
  from?: string;
  to?: string;
  per_page?: string;
}

interface IndexProps {
  searches: Paginated<CacNameSearch>;
  filters: Filters;
  filteredCost: number;
  wallets: Wallet[];
  lowBalanceThreshold: number | null;
  walletEntries: WalletEntry[];
  reconciliations: Reconciliation[];
  entityTypes: string[];
  analytics: Analytics;
}

const PER_PAGE_OPTIONS = [10, 20, 50, 100];

const FIELD =
  "rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

function statusLabel(row: CacNameSearch) {
  if (!row.succeeded) return "Failed";
  return row.available ? "Available" : "Taken";
}

function statusTone(row: CacNameSearch) {
  if (!row.succeeded) return "gray";
  return row.available ? "green" : "red";
}

const typeLabel = (t: string) => t.replace(/[-_]/g, " ");

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Name", key: "name" },
  { label: "Entity type", key: "entity_type" },
  { label: "Status", key: "available", format: (row: CacNameSearch) => statusLabel(row) },
  { label: "Provider", key: "provider", format: (row: CacNameSearch) => providerLabel(row.provider) },
  { label: "Similar names", key: "similar", format: (row: CacNameSearch) => (row.similar ?? []).join("; ") },
  { label: "API cost (NGN)", key: "cost", format: (row: CacNameSearch) => (row.cost === null ? "" : String(row.cost)) },
  { label: "Searched by", key: "user", format: (row: CacNameSearch) => row.user?.name ?? row.ip_address ?? "—" },
  { label: "Date", key: "created_at" },
];

/** Small stat card used in the analytics row above the table. */
function AnalyticsCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:p-4">
      <div className="flex items-center gap-2 text-[#0A1F1C]/40">
        {icon}
        <span className="text-[10px] font-medium uppercase tracking-wide md:text-[11px]">{label}</span>
      </div>
      <div className="mt-1 truncate text-lg font-semibold text-[#0A1F1C] md:mt-2 md:text-[20px]">{value}</div>
      {sub && <div className="mt-0.5 truncate text-[10px] text-[#0A1F1C]/35 md:text-[11px]">{sub}</div>}
    </div>
  );
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function Index({ searches, filters, filteredCost, wallets, lowBalanceThreshold, walletEntries, reconciliations = [], entityTypes, analytics }: IndexProps) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [costDraft, setCostDraft] = useState("");
  const [savingCost, setSavingCost] = useState(false);

  const extraFilters = [filters.provider, filters.from, filters.to].filter(Boolean).length;
  const [moreFilters, setMoreFilters] = useState(extraFilters > 0);

  const lowWallets = wallets.filter((w) => w.low);
  const detail = detailId === null ? null : searches.data.find((s) => s.id === detailId) ?? null;

  function applyFilters(next: Partial<Filters> = {}) {
    router.get(
      route("admin.cac-name-searches.index"),
      {
        search,
        entity_type: filters.entity_type ?? "",
        status: filters.status ?? "",
        provider: filters.provider ?? "",
        from: filters.from ?? "",
        to: filters.to ?? "",
        per_page: filters.per_page ?? "",
        ...next,
      },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  function openDetail(item: CacNameSearch) {
    setDetailId(item.id);
    setCostDraft(item.cost === null ? "" : String(item.cost));
  }

  function saveCost(item: CacNameSearch) {
    if (savingCost) return;
    setSavingCost(true);
    router.patch(
      route("admin.cac-name-searches.update-cost", item.id),
      { cost: costDraft },
      { preserveScroll: true, onFinish: () => setSavingCost(false) }
    );
  }

  function destroy(item: CacNameSearch) {
    if (confirm(`Delete the search record for "${item.name}"?`)) {
      setDetailId(null);
      router.delete(route("admin.cac-name-searches.destroy", item.id), { preserveScroll: true });
    }
  }

  return (
    <>
      <Head title="CAC Name Searches" />

      <div className="mb-3 flex items-start justify-between gap-3 md:mb-5">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">CAC Name Searches</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Company name availability searches by clients and visitors.
          </p>
        </div>
        <button
          onClick={() => setSettingsTab("provider")}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03] md:px-3 md:py-2 md:text-[13px]"
        >
          <Settings size={14} />
          Settings
          <span className="hidden text-[#0A1F1C]/40 md:inline">· {providerLabel(analytics.active_provider)}</span>
          {lowWallets.length > 0 && <span className="h-2 w-2 rounded-full bg-[#B3401F]" />}
        </button>
      </div>

      {lowWallets.length > 0 && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#B3401F]/30 bg-[#B3401F]/[0.05] px-4 py-2.5 md:mb-5"
        >
          <p className="text-[12.5px] text-[#8E2F14] md:text-[13px]">
            <span className="font-semibold">
              {lowWallets.map((w) => `${providerLabel(w.provider)} wallet ${w.balance <= 0 ? "is empty" : "is low"} (${naira(w.balance)})`).join(" · ")}
            </span>
            {lowWallets.some((w) => w.provider === analytics.active_provider) && " — public lookups may start failing."}
          </p>
          <button
            onClick={() => setSettingsTab("wallets")}
            className="rounded-lg bg-[#B3401F] px-3 py-1 text-[12px] font-semibold text-white hover:bg-[#B3401F]/90"
          >
            Fund wallet
          </button>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:gap-3 md:grid-cols-4">
        <AnalyticsCard
          icon={<Search size={16} />}
          label="Total searches"
          value={analytics.total.toLocaleString()}
          sub={`${analytics.unique_searchers.toLocaleString()} unique searchers`}
        />
        <AnalyticsCard icon={<CheckCircle2 size={16} />} label="Available" value={analytics.available.toLocaleString()} />
        <AnalyticsCard
          icon={<XCircle size={16} />}
          label="Taken"
          value={analytics.taken.toLocaleString()}
          sub={analytics.failed > 0 ? `${analytics.failed.toLocaleString()} failed lookups` : undefined}
        />
        <AnalyticsCard icon={<WalletIcon size={16} />} label="API spend" value={naira(analytics.total_cost)} sub="All time" />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder="Search name or searcher…"
            className={`w-full md:max-w-xs ${FIELD}`}
          />
          <select value={filters.status ?? ""} onChange={(e) => applyFilters({ status: e.target.value })} className={FIELD}>
            <option value="">All statuses</option>
            <option value="available">Available</option>
            <option value="taken">Taken</option>
            <option value="failed">Failed</option>
          </select>
          <select value={filters.entity_type ?? ""} onChange={(e) => applyFilters({ entity_type: e.target.value })} className={FIELD}>
            <option value="">All types</option>
            {entityTypes.map((t) => (
              <option key={t} value={t}>{typeLabel(t)}</option>
            ))}
          </select>
          <button
            onClick={() => setMoreFilters(!moreFilters)}
            className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03] md:px-3 md:py-2 md:text-[13px]"
          >
            <Filter size={14} />
            Filters
            {extraFilters > 0 && (
              <span className="rounded-full bg-[#373461] px-1.5 text-[10px] font-semibold leading-4 text-white">{extraFilters}</span>
            )}
          </button>
        </div>

        <div className="order-first ml-auto md:order-none md:ml-0">
          <ExportControls data={searches.data} columns={EXPORT_COLUMNS} filename="cac-name-searches" title="CAC Name Searches" />
        </div>
      </div>

      {moreFilters && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:mb-4 md:gap-3">
          <select value={filters.provider ?? ""} onChange={(e) => applyFilters({ provider: e.target.value })} className={FIELD}>
            <option value="">All providers</option>
            <option value="prembly">Prembly</option>
            <option value="mono">Mono</option>
            <option value="interswitch">Interswitch</option>
            <option value="vas_premium">VAS Premium</option>
          </select>
          <label className="flex items-center gap-1.5 text-[12px] text-[#0A1F1C]/50">
            From
            <input type="date" value={filters.from ?? ""} onChange={(e) => applyFilters({ from: e.target.value })} className={FIELD} />
          </label>
          <label className="flex items-center gap-1.5 text-[12px] text-[#0A1F1C]/50">
            To
            <input type="date" value={filters.to ?? ""} onChange={(e) => applyFilters({ to: e.target.value })} className={FIELD} />
          </label>
          {extraFilters > 0 && (
            <button onClick={() => applyFilters({ provider: "", from: "", to: "" })} className="text-[12px] font-semibold text-[#373461] hover:underline">
              Clear
            </button>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Cost</th>
              <th className="px-4 py-3">Searched by</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {searches.data.map((s) => (
              <tr key={s.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3">
                  <button
                    onClick={() => openDetail(s)}
                    className="text-left font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline"
                    title={`View details for ${s.name}`}
                  >
                    {s.name}
                  </button>
                  <div data-rt-sub className="text-[12px] capitalize text-[#0A1F1C]/40">
                    {typeLabel(s.entity_type)} · {providerLabel(s.provider)}
                  </div>
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <StatusBadge label={statusLabel(s)} tone={statusTone(s)} />
                  {!!s.similar?.length && (
                    <div data-rt-sub className="mt-1 text-[11.5px] text-[#0A1F1C]/40">{s.similar.length} similar</div>
                  )}
                </td>
                <td data-cell="meta" data-label="Cost" className="whitespace-nowrap px-4 py-3 text-[#0A1F1C]/70">
                  {s.cost === null ? <span className="text-[#0A1F1C]/30">—</span> : naira(s.cost)}
                </td>
                <td data-cell="meta" data-label="Searched by" className="px-4 py-3">
                  <div className="text-[#0A1F1C]/70">{s.user ? s.user.name : s.ip_address ?? "—"}</div>
                  <div data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{formatDate(s.created_at)}</div>
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${s.name}`}
                    actions={[
                      { label: "View details", icon: <Eye size={16} />, tone: "accent", onClick: () => openDetail(s) },
                      { label: "Delete", icon: <Trash2 size={16} />, tone: "danger", onClick: () => destroy(s) },
                    ]}
                  />
                </td>
              </tr>
            ))}
            {searches.data.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[13px] text-[#0A1F1C]/40">
                  No searches match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#0A1F1C]/50 md:text-[13px]">
        <label className="flex items-center gap-2">
          Rows
          <select
            aria-label="Rows per page"
            value={filters.per_page ?? "20"}
            onChange={(e) => applyFilters({ per_page: e.target.value })}
            className={FIELD}
          >
            {PER_PAGE_OPTIONS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        {filteredCost > 0 && (
          <span>
            API cost for {searches.total.toLocaleString()} matching {searches.total === 1 ? "search" : "searches"}:{" "}
            <span className="font-semibold text-[#0A1F1C]/70">{naira(filteredCost)}</span>
          </span>
        )}
      </div>

      <Pagination paginator={searches} />

      {detail && (
        <Modal title="Search details" onClose={() => setDetailId(null)}>
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-[15px] font-semibold text-[#0A1F1C]">{detail.name}</p>
                <p className="mt-0.5 text-[12px] capitalize text-[#0A1F1C]/45">{typeLabel(detail.entity_type)}</p>
              </div>
              <StatusBadge label={statusLabel(detail)} tone={statusTone(detail)} />
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12.5px]">
              {[
                ["Provider", providerLabel(detail.provider)],
                ["Searched by", detail.user ? detail.user.name : "Visitor"],
                ["IP address", detail.ip_address ?? "—"],
                ["Date", formatDate(detail.created_at)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</dt>
                  <dd className="mt-0.5 break-words text-[#0A1F1C]/80">{value}</dd>
                </div>
              ))}
            </dl>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45">Cost of this API call (₦)</p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={costDraft}
                  onChange={(e) => setCostDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveCost(detail)}
                  placeholder="Leave empty for none"
                  className="w-44 rounded-lg border border-[#0A1F1C]/12 px-2.5 py-1.5 text-[13px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
                />
                <button
                  onClick={() => saveCost(detail)}
                  disabled={savingCost}
                  className="rounded-lg bg-[#373461] px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-50"
                >
                  {savingCost ? "Saving…" : "Save"}
                </button>
              </div>
            </div>

            {!!detail.similar?.length && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45">Similar names found</p>
                <div className="flex flex-wrap gap-1.5">
                  {detail.similar.map((n) => (
                    <span key={n} className="rounded-full bg-[#0A1F1C]/[0.05] px-2.5 py-1 text-[12px] text-[#0A1F1C]/70">{n}</span>
                  ))}
                </div>
              </div>
            )}

            {!!detail.api_response && (
              <details className="group">
                <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45 hover:text-[#0A1F1C]/70">
                  API response · HTTP {detail.api_response.status}
                </summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#0A1F1C]/[0.04] p-3 text-[12px] leading-relaxed text-[#0A1F1C]/70">
                  {typeof detail.api_response.body === "string"
                    ? detail.api_response.body
                    : JSON.stringify(detail.api_response.body, null, 2)}
                </pre>
              </details>
            )}

            <button
              onClick={() => destroy(detail)}
              className="text-[12.5px] font-semibold text-[#B3401F] hover:underline"
            >
              Delete this record
            </button>
          </div>
        </Modal>
      )}

      {settingsTab && (
        <CacNameSearchSettings
          onClose={() => setSettingsTab(null)}
          initialTab={settingsTab}
          activeProvider={analytics.active_provider}
          callPrices={analytics.call_prices}
          byProvider={analytics.by_provider}
          wallets={wallets}
          walletEntries={walletEntries}
          reconciliations={reconciliations}
          lowBalanceThreshold={lowBalanceThreshold}
        />
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "CAC name searches", href: "/admin/cac-name-searches" },
  ],
};
