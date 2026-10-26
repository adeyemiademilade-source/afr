import { router } from "@inertiajs/react";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import Modal from "@/components/admin/modal";

export type DomainProvider = "namecheap" | "smartweb" | "both";

export interface DomainProviderStat {
  provider: string;
  total: number;
  succeeded: number;
}

export interface TldPriceRow {
  id: number;
  tld: string;
  label: string;
  price: string | null;
  active: boolean;
  sort_order: number;
}

export type DomainSettingsTab = "provider" | "pricing";

export const DOMAIN_PROVIDER_LABEL: Record<DomainProvider, string> = {
  namecheap: "Namecheap",
  smartweb: "SmartWeb",
  both: "Both",
};

const PROVIDER_HINT: Record<DomainProvider, string> = {
  namecheap: "Generic domains (.com, .net, …)",
  smartweb: ".ng-family domains",
  both: "Auto-picks the right one per TLD",
};

const INPUT =
  "w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20 md:py-2";

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45">{title}</p>
      {hint && <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/45">{hint}</p>}
    </div>
  );
}

/**
 * Everything that configures the domain search — which provider answers the
 * public/portal lookups, the USD→NGN rate for premium quotes, and the
 * per-TLD price catalog. Lives in a modal so the searches page stays a
 * clean list. All changes take effect immediately, no deploy needed.
 */
export default function DomainNameSearchSettings({
  onClose,
  initialTab = "provider",
  activeProvider,
  byProvider,
  exchangeRate,
  tldPrices,
}: {
  onClose: () => void;
  initialTab?: DomainSettingsTab;
  activeProvider: DomainProvider;
  byProvider: DomainProviderStat[];
  exchangeRate: number;
  tldPrices: TldPriceRow[];
}) {
  const [tab, setTab] = useState<DomainSettingsTab>(initialTab);

  // ── Provider & rate ────────────────────────────────────────────────
  const [switching, setSwitching] = useState(false);
  const [rate, setRate] = useState(String(exchangeRate));
  const [savingRate, setSavingRate] = useState(false);

  function setProvider(driver: DomainProvider) {
    if (driver === activeProvider || switching) return;
    setSwitching(true);
    router.patch(
      route("admin.domain-name-searches.update-provider"),
      { driver },
      { preserveScroll: true, preserveState: true, onFinish: () => setSwitching(false) }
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

  // ── Extension pricing ──────────────────────────────────────────────
  // Rows always come from the server props; `edits` only overlays what the
  // admin has typed but not yet saved, so adds/removes show up straight away.
  const [edits, setEdits] = useState<Record<number, Partial<TldPriceRow>>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [newTld, setNewTld] = useState({ tld: "", label: "", price: "" });
  const [adding, setAdding] = useState(false);

  const rows = tldPrices.map((r) => ({ ...r, ...edits[r.id] }));

  function patchRow(id: number, patch: Partial<TldPriceRow>) {
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  function saveRow(row: TldPriceRow) {
    setSavingId(row.id);
    router.patch(
      route("admin.domain-name-searches.tld-prices.update", row.id),
      { label: row.label, price: row.price === "" ? null : row.price, active: row.active },
      {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () =>
          setEdits((prev) => {
            const { [row.id]: _saved, ...rest } = prev;
            return rest;
          }),
        onFinish: () => setSavingId(null),
      }
    );
  }

  function toggleActive(row: TldPriceRow) {
    const next = { ...row, active: !row.active };
    patchRow(row.id, { active: next.active });
    saveRow(next);
  }

  function removeRow(row: TldPriceRow) {
    if (!confirm(`Remove ${row.label} from the pricing catalog?`)) return;
    router.delete(route("admin.domain-name-searches.tld-prices.destroy", row.id), { preserveScroll: true, preserveState: true });
  }

  function addTld(e: FormEvent) {
    e.preventDefault();
    if (!newTld.tld.trim() || !newTld.label.trim() || adding) return;
    setAdding(true);
    router.post(
      route("admin.domain-name-searches.tld-prices.store"),
      { tld: newTld.tld.trim(), label: newTld.label.trim(), price: newTld.price || null },
      {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => setNewTld({ tld: "", label: "", price: "" }),
        onFinish: () => setAdding(false),
      }
    );
  }

  const stat = (p: string) => byProvider.find((s) => s.provider === p);

  return (
    <Modal title="Domain search settings" onClose={onClose} size="wide">
      <div className="mb-5 flex gap-1 rounded-xl bg-[#0A1F1C]/[0.05] p-1">
        {([
          ["provider", "Provider & rate"],
          ["pricing", "Extension pricing"],
        ] as [DomainSettingsTab, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-colors md:text-[13px] ${
              tab === key ? "bg-white text-[#0A1F1C] shadow-sm" : "text-[#0A1F1C]/55 hover:text-[#0A1F1C]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "provider" && (
        <div className="space-y-6">
          <div>
            <SectionTitle
              title="Domain-search provider"
              hint="Which service answers the public and order-wizard lookups. Takes effect immediately."
            />
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(Object.keys(DOMAIN_PROVIDER_LABEL) as DomainProvider[]).map((p) => {
                const active = activeProvider === p;
                const s = stat(p);
                return (
                  <button
                    key={p}
                    onClick={() => setProvider(p)}
                    disabled={switching}
                    className={`rounded-xl border p-3 text-left transition-colors disabled:opacity-60 ${
                      active ? "border-[#373461] bg-[#373461]/[0.04]" : "border-[#0A1F1C]/10 hover:bg-[#0A1F1C]/[0.02]"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${active ? "border-[#373461]" : "border-[#0A1F1C]/25"}`}>
                          {active && <span className="h-2 w-2 rounded-full bg-[#373461]" />}
                        </span>
                        <span className="text-[13.5px] font-semibold text-[#0A1F1C]">{DOMAIN_PROVIDER_LABEL[p]}</span>
                      </span>
                      {active && <span className="rounded-full bg-[#373461]/10 px-2 py-0.5 text-[10px] font-semibold text-[#373461]">Active</span>}
                    </span>
                    <span className="mt-1 block text-[11.5px] text-[#0A1F1C]/50">{PROVIDER_HINT[p]}</span>
                    {s && <span className="mt-1 block text-[11px] text-[#0A1F1C]/40">{s.succeeded}/{s.total} succeeded</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <SectionTitle
              title="USD → NGN exchange rate"
              hint="Converts Namecheap's premium-domain price (always quoted in USD) to Naira. Applies to new checks going forward."
            />
            <form onSubmit={saveRate} className="flex items-center gap-2">
              <span className="text-[13px] text-[#0A1F1C]/50">$1 = ₦</span>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className={`${INPUT} max-w-[9rem]`}
              />
              <button
                type="submit"
                disabled={savingRate}
                className="rounded-lg bg-[#373461] px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-50 md:py-2"
              >
                {savingRate ? "Saving…" : "Save"}
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === "pricing" && (
        <div className="space-y-6">
          <div>
            <SectionTitle
              title="Standard registration price per extension"
              hint="Powers the price shown for a single-domain check and the extension picker in the order wizard. Edits save when you leave a field."
            />
            {rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#0A1F1C]/15 py-6 text-center text-[12.5px] text-[#0A1F1C]/40">
                No extensions yet — add one below.
              </p>
            ) : (
              <ul className="max-h-72 divide-y divide-[#0A1F1C]/6 overflow-y-auto rounded-xl border border-[#0A1F1C]/8 px-3">
                {rows.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center gap-2 py-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Label for ${row.tld}`}
                        value={row.label}
                        onChange={(e) => patchRow(row.id, { label: e.target.value })}
                        onBlur={() => edits[row.id] && saveRow(row)}
                        className={`${INPUT} max-w-[7.5rem]`}
                      />
                      <span className="truncate text-[11.5px] text-[#0A1F1C]/40">{row.tld}</span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-label={`Price for ${row.tld}`}
                      value={row.price ?? ""}
                      placeholder="₦ price"
                      onChange={(e) => patchRow(row.id, { price: e.target.value })}
                      onBlur={() => edits[row.id] && saveRow(row)}
                      className={`${INPUT} max-w-[7.5rem]`}
                    />
                    <button
                      type="button"
                      onClick={() => toggleActive(row)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        row.active ? "bg-[#EAE9F4] text-[#373461]" : "bg-[#F1F1EF] text-[#0A1F1C]/45"
                      }`}
                    >
                      {row.active ? "Active" : "Inactive"}
                    </button>
                    <span className="flex w-16 items-center justify-end">
                      {savingId === row.id ? (
                        <span className="text-[11px] text-[#0A1F1C]/40">Saving…</span>
                      ) : (
                        <button type="button" onClick={() => removeRow(row)} className="text-[11.5px] font-medium text-[#B3401F] hover:underline">
                          Remove
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form onSubmit={addTld}>
            <SectionTitle title="Add an extension" hint={'TLD without the dot, e.g. "biz.ng".'} />
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
              <input
                type="text"
                aria-label="TLD"
                value={newTld.tld}
                onChange={(e) => setNewTld((p) => ({ ...p, tld: e.target.value }))}
                placeholder="biz.ng"
                className={INPUT}
              />
              <input
                type="text"
                aria-label="Display label"
                value={newTld.label}
                onChange={(e) => setNewTld((p) => ({ ...p, label: e.target.value }))}
                placeholder=".biz.ng"
                className={INPUT}
              />
              <input
                type="number"
                min={0}
                step="0.01"
                aria-label="Price"
                value={newTld.price}
                onChange={(e) => setNewTld((p) => ({ ...p, price: e.target.value }))}
                placeholder="Price (₦, optional)"
                className={INPUT}
              />
              <button
                type="submit"
                disabled={adding || !newTld.tld.trim() || !newTld.label.trim()}
                className="rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-50 md:py-2"
              >
                {adding ? "Adding…" : "Add TLD"}
              </button>
            </div>
          </form>
        </div>
      )}
    </Modal>
  );
}
