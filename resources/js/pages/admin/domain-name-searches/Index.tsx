import { Head, router } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import DomainNameSearchSettings, {
  DOMAIN_PROVIDER_LABEL,
  DomainProvider,
  DomainProviderStat,
  DomainSettingsTab,
  TldPriceRow,
} from "@/components/admin/domain-name-search-settings";

import { route } from "ziggy-js";
import { CheckCircle2, Eye, Filter, Percent, Search, Settings, XCircle } from "lucide-react";

/**
 * "yy-mm-dd h:m:s" per spec — deliberately not toLocaleString() (used on the
 * mirrored cac-name-searches page) since that renders differently per
 * admin's browser locale; this table wants one fixed, sortable-looking
 * format regardless of who's viewing it.
 */
function formatTimestamp(value: string): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${yy}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

interface SearchUser {
  id: number;
  name: string;
  email: string;
}

interface DomainSearchRow {
  id: number;
  domain: string;
  available: boolean | null;
  premium: boolean;
  price: string | null;
  succeeded: boolean;
  provider: string | null;
  ip_address: string | null;
  location: string | null;
  created_at: string;
  user: SearchUser | null;
}

interface PaginatedSearches {
  data: DomainSearchRow[];
  from: number | null;
  to: number | null;
  total: number;
  last_page: number;
  links: { url: string | null; label: string; active: boolean }[];
}

interface Filters {
  domain?: string;
  status?: "available" | "taken" | "failed";
  provider?: string;
  from?: string;
  to?: string;
  per_page?: string;
}

interface Stats {
  total_30d: number;
  failed_30d: number;
  available_30d: number;
  taken_30d: number;
  success_rate_30d: number | null;
  active_provider: DomainProvider;
  by_provider: DomainProviderStat[];
}

interface Props {
  searches: PaginatedSearches;
  filters: Filters;
  stats: Stats;
  tldPrices: TldPriceRow[];
  exchangeRate: number;
}

const PER_PAGE_OPTIONS = [10, 20, 50, 100];

const FIELD =
  "rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

const providerName = (p: string | null | undefined) =>
  p ? DOMAIN_PROVIDER_LABEL[p as DomainProvider] ?? p.charAt(0).toUpperCase() + p.slice(1) : "—";

function statusLabel(row: DomainSearchRow) {
  if (!row.succeeded) return "Failed";
  if (row.available) return row.premium ? "Available · premium" : "Available";
  return "Taken";
}

function statusTone(row: DomainSearchRow) {
  if (!row.succeeded) return "gray";
  return row.available ? "green" : "red";
}

const naira = (value: string | null) => (value ? `₦${Number(value).toLocaleString()}` : null);

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Domain", key: "domain" },
  { label: "Status", key: "available", format: (row: DomainSearchRow) => statusLabel(row) },
  { label: "Price (NGN)", key: "price", format: (row: DomainSearchRow) => row.price ?? "" },
  { label: "Provider", key: "provider", format: (row: DomainSearchRow) => providerName(row.provider) },
  { label: "Checked by", key: "user", format: (row: DomainSearchRow) => row.user?.name ?? row.ip_address ?? "—" },
  { label: "IP address", key: "ip_address", format: (row: DomainSearchRow) => row.ip_address ?? "" },
  { label: "Location", key: "location", format: (row: DomainSearchRow) => row.location ?? "" },
  { label: "Checked", key: "created_at", format: (row: DomainSearchRow) => formatTimestamp(row.created_at) },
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

export default function Index({ searches, filters, stats, tldPrices, exchangeRate }: Props) {
  const [domain, setDomain] = useState(filters.domain ?? "");
  const [settingsTab, setSettingsTab] = useState<DomainSettingsTab | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  const extraFilters = [filters.provider, filters.from, filters.to].filter(Boolean).length;
  const [moreFilters, setMoreFilters] = useState(extraFilters > 0);

  const detail = detailId === null ? null : searches.data.find((s) => s.id === detailId) ?? null;

  function applyFilters(next: Partial<Filters> = {}) {
    const merged = {
      domain,
      status: filters.status ?? "",
      provider: filters.provider ?? "",
      from: filters.from ?? "",
      to: filters.to ?? "",
      per_page: filters.per_page ?? "",
      ...next,
    };
    // Empty values are left out so the URL (and the controller's validation)
    // only ever sees filters that are actually set.
    const params = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== "" && v !== undefined));
    router.get(route("admin.domain-name-searches.index"), params, { preserveState: true, preserveScroll: true, replace: true });
  }

  return (
    <>
      <Head title="Domain Name Searches" />

      <div className="mb-3 flex items-start justify-between gap-3 md:mb-5">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Domain Name Searches</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Availability checks from the welcome page and the branding-package order wizard.
          </p>
        </div>
        <button
          onClick={() => setSettingsTab("provider")}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03] md:px-3 md:py-2 md:text-[13px]"
        >
          <Settings size={14} />
          Settings
          <span className="hidden text-[#0A1F1C]/40 md:inline">· {providerName(stats.active_provider)}</span>
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:gap-3 md:grid-cols-4">
        <AnalyticsCard icon={<Search size={16} />} label="Checks" value={stats.total_30d.toLocaleString()} sub="Last 30 days" />
        <AnalyticsCard icon={<CheckCircle2 size={16} />} label="Available" value={stats.available_30d.toLocaleString()} sub="Last 30 days" />
        <AnalyticsCard icon={<XCircle size={16} />} label="Taken" value={stats.taken_30d.toLocaleString()} sub="Last 30 days" />
        <AnalyticsCard
          icon={<Percent size={16} />}
          label="Success rate"
          value={stats.success_rate_30d === null ? "—" : `${stats.success_rate_30d}%`}
          sub={`${stats.failed_30d.toLocaleString()} provider failures`}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder="Search domain…"
            className={`w-full md:max-w-xs ${FIELD}`}
          />
          <select value={filters.status ?? ""} onChange={(e) => applyFilters({ status: e.target.value as Filters["status"] })} className={FIELD}>
            <option value="">All statuses</option>
            <option value="available">Available</option>
            <option value="taken">Taken</option>
            <option value="failed">Provider failed</option>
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
          <ExportControls data={searches.data} columns={EXPORT_COLUMNS} filename="domain-name-searches" title="Domain Name Searches" />
        </div>
      </div>

      {moreFilters && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:mb-4 md:gap-3">
          <select value={filters.provider ?? ""} onChange={(e) => applyFilters({ provider: e.target.value })} className={FIELD}>
            <option value="">All providers</option>
            <option value="namecheap">Namecheap</option>
            <option value="smartweb">SmartWeb</option>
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
              <th className="px-4 py-3">Domain</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Checked by</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {searches.data.map((s) => (
              <tr key={s.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3">
                  <button
                    onClick={() => setDetailId(s.id)}
                    className="break-all text-left font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline"
                    title={`View details for ${s.domain}`}
                  >
                    {s.domain}
                  </button>
                  <div data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{providerName(s.provider)}</div>
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <StatusBadge label={statusLabel(s)} tone={statusTone(s)} />
                </td>
                <td data-cell="meta" data-label="Price" className="whitespace-nowrap px-4 py-3 text-[#0A1F1C]/70">
                  {naira(s.price) ?? <span className="text-[#0A1F1C]/30">—</span>}
                </td>
                <td data-cell="meta" data-label="Checked by" className="px-4 py-3">
                  <div className="text-[#0A1F1C]/70" title={s.user?.email}>{s.user ? s.user.name : s.ip_address ?? "—"}</div>
                  <div data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{formatTimestamp(s.created_at)}</div>
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${s.domain}`}
                    actions={[{ label: "View details", icon: <Eye size={16} />, tone: "accent", onClick: () => setDetailId(s.id) }]}
                  />
                </td>
              </tr>
            ))}
            {searches.data.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[13px] text-[#0A1F1C]/40">
                  No domain searches match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <div className="mt-3 flex items-center gap-2 text-[12px] text-[#0A1F1C]/50 md:text-[13px]">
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
        <span>{searches.total.toLocaleString()} {searches.total === 1 ? "check" : "checks"}</span>
      </div>

      <Pagination paginator={searches} />

      {detail && (
        <Modal title="Check details" onClose={() => setDetailId(null)}>
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-all text-[15px] font-semibold text-[#0A1F1C]">{detail.domain}</p>
              <StatusBadge label={statusLabel(detail)} tone={statusTone(detail)} />
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12.5px]">
              {[
                ["Price", naira(detail.price) ?? "—"],
                ["Provider", providerName(detail.provider)],
                ["Checked by", detail.user ? `${detail.user.name} (${detail.user.email})` : "Visitor"],
                ["IP address", detail.ip_address ? `${detail.ip_address}${detail.location ? ` · ${detail.location}` : ""}` : "—"],
                ["Checked", formatTimestamp(detail.created_at)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</dt>
                  <dd className="mt-0.5 break-words text-[#0A1F1C]/80">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Modal>
      )}

      {settingsTab && (
        <DomainNameSearchSettings
          onClose={() => setSettingsTab(null)}
          initialTab={settingsTab}
          activeProvider={stats.active_provider}
          byProvider={stats.by_provider}
          exchangeRate={exchangeRate}
          tldPrices={tldPrices}
        />
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Domain name searches", href: "/admin/domain-name-searches" },
  ],
};
