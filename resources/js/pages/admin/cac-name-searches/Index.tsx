import { Head, router } from "@inertiajs/react";
import { Fragment, useState } from "react";
import Pagination from "@/components/admin/pagination";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";

import { route } from "ziggy-js";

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
  succeeded: boolean;
  provider: string | null;
  ip_address: string | null;
  user: SearchUser | null;
  created_at: string;
}

interface Paginated<T> {
  data: T[];
  links: { url: string | null; label: string; active: boolean }[];
}

interface ProviderStat {
  provider: string;
  total: number;
  succeeded: number;
}

interface Analytics {
  total: number;
  available: number;
  taken: number;
  failed: number;
  unique_searchers: number;
  top_entity_type: string | null;
  active_provider: string;
  by_provider: ProviderStat[];
}

interface IndexProps {
  searches: Paginated<CacNameSearch>;
  filters: { search?: string; entity_type?: string; status?: string; provider?: string };
  entityTypes: string[];
  analytics: Analytics;
}

function statusLabel(row: CacNameSearch) {
  if (!row.succeeded) return "Failed";
  return row.available ? "Available" : "Taken";
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Name", key: "name" },
  { label: "Entity type", key: "entity_type" },
  { label: "Status", key: "available", format: (row: CacNameSearch) => statusLabel(row) },
  { label: "Provider", key: "provider" },
  { label: "Similar names", key: "similar", format: (row: CacNameSearch) => (row.similar ?? []).join("; ") },
  { label: "Searched by", key: "user", format: (row: CacNameSearch) => row.user?.name ?? row.ip_address ?? "—" },
  { label: "Date", key: "created_at" },
];

export default function Index({ searches, filters, entityTypes, analytics }: IndexProps) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [switchingProvider, setSwitchingProvider] = useState(false);

  function setProvider(driver: "prembly" | "mono") {
    if (driver === analytics.active_provider || switchingProvider) return;
    setSwitchingProvider(true);
    router.patch(
      route("admin.cac-name-searches.update-provider"),
      { driver },
      { preserveScroll: true, onFinish: () => setSwitchingProvider(false) }
    );
  }

  function applyFilters(next: Partial<{ search: string; entity_type: string; status: string; provider: string }>) {
    router.get(
      route("admin.cac-name-searches.index"),
      {
        search,
        entity_type: filters.entity_type ?? "",
        status: filters.status ?? "",
        provider: filters.provider ?? "",
        ...next,
      },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  function destroy(item: CacNameSearch) {
    if (confirm(`Delete the search record for "${item.name}"?`)) {
      router.delete(route("admin.cac-name-searches.destroy", item.id), { preserveScroll: true });
    }
  }

  return (
    <>
      <Head title="CAC Name Searches" />

      {/* Analytics */}
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <AnalyticsCard label="Total searches" value={analytics.total} />
        <AnalyticsCard label="Available" value={analytics.available} accent="#0B6E4F" />
        <AnalyticsCard label="Taken" value={analytics.taken} accent="#B3401F" />
        <AnalyticsCard label="Failed lookups" value={analytics.failed} sub="Provider call errored" />
        <AnalyticsCard
          label="Unique searchers"
          value={analytics.unique_searchers}
          sub={analytics.top_entity_type ? `Top type: ${analytics.top_entity_type}` : undefined}
          accent="#C9A227"
        />
      </div>

      {/* Provider toggle */}
      <div className="mb-5 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Name-search provider</p>
            <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
              Switches which API powers the public name-search widget — takes effect immediately, no deploy needed.
            </p>
          </div>
          <div className="flex overflow-hidden rounded-xl border border-[#0A1F1C]/12">
            {(["prembly", "mono"] as const).map((driver) => (
              <button
                key={driver}
                onClick={() => setProvider(driver)}
                disabled={switchingProvider}
                className={`px-4 py-2 text-[13px] font-semibold capitalize transition-colors disabled:opacity-50 ${
                  analytics.active_provider === driver
                    ? "bg-[#0A1F1C] text-white"
                    : "bg-white text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/5"
                }`}
              >
                {driver}
              </button>
            ))}
          </div>
        </div>
        {!!analytics.by_provider.length && (
          <p className="mt-3 text-[11.5px] text-[#0A1F1C]/40">
            {analytics.by_provider.map((p) => `${p.provider}: ${p.succeeded}/${p.total} succeeded`).join(" · ")}
          </p>
        )}
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters({ search })}
            placeholder="Search by name…"
            className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
          />
          <select
            value={filters.entity_type ?? ""}
            onChange={(e) => applyFilters({ entity_type: e.target.value })}
            className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
          >
            <option value="">All types</option>
            {entityTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            value={filters.status ?? ""}
            onChange={(e) => applyFilters({ status: e.target.value })}
            className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
          >
            <option value="">All statuses</option>
            <option value="available">Available</option>
            <option value="taken">Taken</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={filters.provider ?? ""}
            onChange={(e) => applyFilters({ provider: e.target.value })}
            className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
          >
            <option value="">All providers</option>
            <option value="prembly">Prembly</option>
            <option value="mono">Mono</option>
          </select>
        </div>

        <ExportControls data={searches.data} columns={EXPORT_COLUMNS} filename="cac-name-searches" title="CAC Name Searches" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Provider</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Searched by</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {searches.data.map((s) => (
              <Fragment key={s.id}>
                <tr className="border-b border-[#0A1F1C]/6 last:border-0">
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-[#0A1F1C]/50">{s.entity_type}</td>
                  <td className="px-4 py-3 text-[#0A1F1C]/50 capitalize">{s.provider ?? "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge search={s} />
                  </td>
                  <td className="px-4 py-3 text-[#0A1F1C]/50">{s.user ? s.user.name : s.ip_address ?? "—"}</td>
                  <td className="px-4 py-3 text-[#0A1F1C]/50">{new Date(s.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3">
                      {!!s.similar?.length && (
                        <button
                          onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                          className="font-semibold text-[#0A1F1C]/60"
                        >
                          {expanded === s.id ? "Hide similar" : `Similar (${s.similar.length})`}
                        </button>
                      )}
                      <button onClick={() => destroy(s)} className="font-semibold text-[#B3401F]">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
                {expanded === s.id && !!s.similar?.length && (
                  <tr className="border-b border-[#0A1F1C]/6 bg-[#0A1F1C]/[0.02]">
                    <td colSpan={7} className="px-4 py-3 text-[13px] text-[#0A1F1C]/60">
                      {s.similar.join(", ")}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4">
        <Pagination links={searches.links} />
      </div>
    </>
  );
}

function StatusBadge({ search }: { search: CacNameSearch }) {
  if (!search.succeeded) {
    return (
      <span className="rounded-full bg-[#F1F1EF] px-2.5 py-1 text-[11px] font-semibold text-[#0A1F1C]/40">
        Failed
      </span>
    );
  }
  return search.available ? (
    <span className="rounded-full bg-[#EAF4EF] px-2.5 py-1 text-[11px] font-semibold text-[#0B6E4F]">Available</span>
  ) : (
    <span className="rounded-full bg-[#FBEAE3] px-2.5 py-1 text-[11px] font-semibold text-[#B3401F]">Taken</span>
  );
}

function AnalyticsCard({ label, value, sub, accent = "#0A1F1C" }: { label: string; value: string | number; sub?: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</p>
      <p className="mt-1 truncate text-[20px] font-semibold" style={{ color: accent }}>{value}</p>
      {sub && <p className="mt-0.5 text-[11.5px] text-[#0A1F1C]/40">{sub}</p>}
    </div>
  );
}