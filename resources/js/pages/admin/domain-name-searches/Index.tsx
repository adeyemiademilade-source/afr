import { Head, router } from "@inertiajs/react";
import ResponsiveTable from "@/components/responsive-table";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import { CheckCircle2, XCircle, AlertTriangle, Search, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/**
 * "yy-mm-dd h:m:s" per spec — deliberately not toLocaleString() (used on
 * the mirrored cac-name-searches page) since that renders differently
 * per admin's browser locale; this table wants one fixed, sortable-
 * looking format regardless of who's viewing it.
 */
function formatTimestamp(value: string): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${yy}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// Assumption: no shared admin-portal layout was established anywhere in
// this bundle (same situation New.tsx flagged for the client side) — swap
// in whatever AdminLayout the rest of resources/js/pages/admin/** uses.
// import AdminLayout from "@/layouts/AdminLayout";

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
  links: { url: string | null; label: string; active: boolean }[];
  current_page: number;
  last_page: number;
  total: number;
}

interface Filters {
  domain?: string;
  status?: "available" | "taken" | "failed";
  from?: string;
  to?: string;
}

interface ProviderStat {
  provider: string;
  total: number;
  succeeded: number;
}

interface Stats {
  total_30d: number;
  failed_30d: number;
  success_rate_30d: number | null;
  active_provider: "namecheap" | "smartweb" | "both";
  by_provider: ProviderStat[];
}

const PROVIDER_OPTIONS = ["namecheap", "smartweb", "both"] as const;

const PROVIDER_LABEL: Record<(typeof PROVIDER_OPTIONS)[number], string> = {
  namecheap: "Namecheap",
  smartweb: "SmartWeb",
  both: "Both",
};

interface TldPriceRow {
  id: number;
  tld: string;
  label: string;
  price: string | null;
  active: boolean;
  sort_order: number;
}

interface Props {
  searches: PaginatedSearches;
  filters: Filters;
  stats: Stats;
  tldPrices: TldPriceRow[];
  exchangeRate: number;
}

function StatusBadge({ row }: { row: DomainSearchRow }) {
  if (!row.succeeded) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
        <AlertTriangle className="h-3.5 w-3.5" />
        Provider failed
      </span>
    );
  }
  if (row.available) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Available{row.premium ? " (premium)" : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
      <XCircle className="h-3.5 w-3.5" />
      Taken
    </span>
  );
}

/**
 * Manages DomainTldPrice rows — the standard registration price per TLD
 * that both the single-domain check and the client-facing extension
 * picker (New.tsx's DomainExtensionPicker) fall back to. Inline-editable
 * rather than a separate edit page: this is a short, flat list an admin
 * touches occasionally (a price change, adding a TLD), not a record with
 * enough fields to warrant its own form page.
 */
function TldPricingPanel({ tldPrices }: { tldPrices: TldPriceRow[] }) {
  const [rows, setRows] = useState(tldPrices);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [newTld, setNewTld] = useState({ tld: "", label: "", price: "" });
  const [adding, setAdding] = useState(false);
  // Collapsed by default — this is a catalog an admin dips into
  // occasionally, not something that needs to stay open (and expanded)
  // every time the search log itself is what's being reviewed.
  const [open, setOpen] = useState(false);

  function patchRow(id: number, patch: Partial<TldPriceRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function saveRow(row: TldPriceRow) {
    setSavingId(row.id);
    router.patch(
      route("admin.domain-name-searches.tld-prices.update", row.id),
      { label: row.label, price: row.price === "" ? null : row.price, active: row.active },
      { preserveScroll: true, preserveState: true, onFinish: () => setSavingId(null) }
    );
  }

  function toggleActive(row: TldPriceRow) {
    const next = { ...row, active: !row.active };
    patchRow(row.id, { active: next.active });
    saveRow(next);
  }

  function removeRow(row: TldPriceRow) {
    if (!confirm(`Remove ${row.label} from the pricing catalog?`)) return;
    router.delete(route("admin.domain-name-searches.tld-prices.destroy", row.id), {
      preserveScroll: true,
      onSuccess: () => setRows((prev) => prev.filter((r) => r.id !== row.id)),
    });
  }

  function addTld(e: FormEvent) {
    e.preventDefault();
    if (!newTld.tld.trim() || !newTld.label.trim()) return;
    setAdding(true);
    router.post(
      route("admin.domain-name-searches.tld-prices.store"),
      { tld: newTld.tld.trim(), label: newTld.label.trim(), price: newTld.price || null },
      {
        preserveScroll: true,
        onSuccess: () => setNewTld({ tld: "", label: "", price: "" }),
        onFinish: () => setAdding(false),
      }
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 text-left">
          <div>
            <p className="text-xs font-medium uppercase text-slate-400">Extension pricing</p>
            <p className="mt-1 text-sm text-slate-500">
              Standard (non-premium) registration price per TLD — powers the price shown for a single-domain check
              and the extension picker in the order wizard. Changes take effect immediately, no deploy needed.
            </p>
          </div>
          <ChevronDown
            className={`h-4 w-4 flex-none text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </CollapsibleTrigger>

        <CollapsibleContent>
          <ResponsiveTable className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase text-slate-400">
                <th className="pb-2 pr-3">Extension</th>
                <th className="pb-2 pr-3">Price (₦)</th>
                <th className="pb-2 pr-3">Active</th>
                <th className="pb-2"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 last:border-0">
                  <td data-cell="title" className="py-2 pr-3">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => patchRow(row.id, { label: e.target.value })}
                      onBlur={() => saveRow(rows.find((r) => r.id === row.id)!)}
                      className="w-28 rounded-md border border-slate-300 px-2 py-1 text-sm"
                    />
                    <span className="ml-1 text-xs text-slate-400">({row.tld})</span>
                  </td>
                  <td data-cell="meta" data-label="Price (₦)" className="py-2 pr-3">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={row.price ?? ""}
                      placeholder="—"
                      onChange={(e) => patchRow(row.id, { price: e.target.value })}
                      onBlur={() => saveRow(rows.find((r) => r.id === row.id)!)}
                      className="w-28 rounded-md border border-slate-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td data-cell="status" className="py-2 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleActive(row)}
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        row.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {row.active ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td data-cell="actions" className="py-2 text-right">
                    {savingId === row.id && <span className="mr-2 text-xs text-slate-400">Saving…</span>}
                    <button
                      type="button"
                      onClick={() => removeRow(row)}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>

          <form onSubmit={addTld} className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-200 pt-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">TLD (no dot, e.g. "biz.ng")</label>
              <input
                type="text"
                value={newTld.tld}
                onChange={(e) => setNewTld((prev) => ({ ...prev, tld: e.target.value }))}
                placeholder="biz.ng"
                className="w-32 rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">Display label</label>
              <input
                type="text"
                value={newTld.label}
                onChange={(e) => setNewTld((prev) => ({ ...prev, label: e.target.value }))}
                placeholder=".biz.ng"
                className="w-32 rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-500">Price (₦)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={newTld.price}
                onChange={(e) => setNewTld((prev) => ({ ...prev, price: e.target.value }))}
                placeholder="Optional"
                className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-[12.5px] font-medium text-white md:text-sm disabled:opacity-50"
            >
              Add TLD
            </button>
          </form>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

export default function Index({ searches, filters, stats, tldPrices, exchangeRate }: Props) {
  const [domain, setDomain] = useState(filters.domain ?? "");
  const [status, setStatus] = useState(filters.status ?? "");
  const [from, setFrom] = useState(filters.from ?? "");
  const [to, setTo] = useState(filters.to ?? "");
  const [switchingProvider, setSwitchingProvider] = useState(false);
  const [rate, setRate] = useState(String(exchangeRate));
  const [savingRate, setSavingRate] = useState(false);

  function setProvider(driver: (typeof PROVIDER_OPTIONS)[number]) {
    if (driver === stats.active_provider || switchingProvider) return;
    setSwitchingProvider(true);
    router.patch(
      route("admin.domain-name-searches.update-provider"),
      { driver },
      { preserveScroll: true, preserveState: true, onFinish: () => setSwitchingProvider(false) }
    );
  }

  function saveRate(e: FormEvent) {
    e.preventDefault();
    if (!rate || savingRate) return;
    setSavingRate(true);
    router.patch(
      route("admin.domain-name-searches.update-exchange-rate"),
      { usd_to_ngn_rate: rate },
      { preserveScroll: true, preserveState: true, onFinish: () => setSavingRate(false) }
    );
  }

  const applyFilters = (e: FormEvent) => {
    e.preventDefault();
    router.get(
      route("admin.domain-name-searches.index"),
      {
        domain: domain || undefined,
        status: status || undefined,
        from: from || undefined,
        to: to || undefined,
      },
      { preserveState: true, replace: true }
    );
  };

  const clearFilters = () => {
    setDomain("");
    setStatus("");
    setFrom("");
    setTo("");
    router.get(route("admin.domain-name-searches.index"), {}, { replace: true });
  };

  return (
    <>
      <Head title="Domain Name Searches" />
      <div className="space-y-4 md:space-y-6 md:p-6">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Domain Name Searches</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Namecheap and SmartWeb availability checks made from the welcome page and the branding-package
            order wizard.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 md:gap-4">
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Checks (30d)</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{stats.total_30d}</div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Provider failures (30d)</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">{stats.failed_30d}</div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2.5 md:p-4">
            <div className="text-[10px] font-medium uppercase text-slate-400 md:text-xs">Success rate (30d)</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900 md:mt-1 md:text-2xl">
              {stats.success_rate_30d === null ? "—" : `${stats.success_rate_30d}%`}
            </div>
          </div>
        </div>

        {/* Provider toggle */}
        <div className="rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase text-slate-400">Domain-search provider</p>
              <p className="mt-1 text-sm text-slate-500">
                Namecheap covers generic domains, SmartWeb covers .ng-family domains. "Both" auto-picks the
                right one per TLD. Takes effect immediately — no deploy needed.
              </p>
            </div>
            <div className="flex overflow-hidden rounded-md border border-slate-300">
              {PROVIDER_OPTIONS.map((driver) => (
                <button
                  key={driver}
                  type="button"
                  onClick={() => setProvider(driver)}
                  disabled={switchingProvider}
                  className={`px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
                    stats.active_provider === driver
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {PROVIDER_LABEL[driver]}
                </button>
              ))}
            </div>
          </div>
          {!!stats.by_provider.length && (
            <p className="mt-3 text-xs text-slate-400">
              {stats.by_provider.map((p) => `${p.provider}: ${p.succeeded}/${p.total} succeeded`).join(" · ")}
            </p>
          )}
        </div>

        {/* Exchange rate — converts Namecheap's premium-domain USD
            quote to Naira before it's ever shown to a client or logged
            here (see the public DomainNameSearchController::resolvePrice()).
            Only affects premium-domain checks; the standard TLD prices
            below are already staff-set in Naira directly. */}
        <div className="rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase text-slate-400">USD → NGN exchange rate</p>
              <p className="mt-1 text-sm text-slate-500">
                Used to convert Namecheap's premium-domain price (always quoted in USD) to Naira. Applies to new
                checks going forward — takes effect immediately, no deploy needed.
              </p>
            </div>
            <form onSubmit={saveRate} className="flex items-center gap-2">
              <span className="text-sm text-slate-400">$1 = ₦</span>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
              <button
                type="submit"
                disabled={savingRate}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-[12.5px] font-medium text-white md:text-sm disabled:opacity-50"
              >
                {savingRate ? "Saving…" : "Save"}
              </button>
            </form>
          </div>
        </div>

        <TldPricingPanel tldPrices={tldPrices} />

        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 p-3 md:gap-3 md:p-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500">Domain</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="example.com"
                className="w-full md:w-56 rounded-md border border-slate-300 py-1.5 pl-8 pr-2 text-[12.5px] md:text-sm"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Filters["status"] | "")}
              className="rounded-md border border-slate-300 py-1.5 px-2 text-sm"
            >
              <option value="">All</option>
              <option value="available">Available</option>
              <option value="taken">Taken</option>
              <option value="failed">Provider failed</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500">From</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-md border border-slate-300 py-1.5 px-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500">To</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-md border border-slate-300 py-1.5 px-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-3 py-1.5 text-[12.5px] font-medium text-white md:text-sm"
            >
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
                <th className="px-4 py-2 text-left font-medium text-slate-500">Domain</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Status</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Price</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Client</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Provider</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">IP</th>
                <th className="px-4 py-2 text-left font-medium text-slate-500">Checked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {searches.data.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No domain searches match these filters.
                  </td>
                </tr>
              )}
              {searches.data.map((row) => (
                <tr key={row.id}>
                  <td data-cell="title" className="px-4 py-2 font-medium text-slate-900">{row.domain}</td>
                  <td data-cell="status" className="px-4 py-2">
                    <StatusBadge row={row} />
                  </td>
                  <td data-cell="meta" data-label="Price" className="px-4 py-2 text-slate-600">
                    {row.price ? `₦${Number(row.price).toLocaleString()}` : "—"}
                  </td>
                  <td data-cell="meta" data-label="Client" className="px-4 py-2 text-slate-600">
                    {row.user ? (
                      <span title={row.user.email}>{row.user.name}</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td data-cell="meta" data-label="Provider" className="px-4 py-2 text-slate-600">{row.provider ?? "—"}</td>
                  <td data-cell="meta" data-label="IP" className="px-4 py-2 text-slate-400">
                    {row.ip_address ?? "—"}
                    {row.location && <span className="ml-1">({row.location})</span>}
                  </td>
                  <td data-cell="meta" data-label="Checked" className="px-4 py-2 text-slate-400">{formatTimestamp(row.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>

        {searches.last_page > 1 && (
          <div className="flex flex-wrap gap-1">
            {searches.links.map((link, i) => (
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

Index.layout = {
  breadcrumbs: [
    { title: "Domain name searches", href: "/admin/domain-name-searches" },
  ],
};
