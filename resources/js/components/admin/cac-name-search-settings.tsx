import { Link, router } from "@inertiajs/react";
import { useState } from "react";
import { route } from "ziggy-js";
import Modal from "@/components/admin/modal";
import { naira, PROVIDERS, Provider, providerLabel } from "@/lib/cac-name-search";

export interface Wallet {
  provider: string;
  tracking: boolean;
  since: string | null;
  funded: number;
  spent: number;
  balance: number;
  low: boolean;
}

export interface WalletEntry {
  id: number;
  provider: string;
  type: "topup" | "adjustment";
  amount: number;
  funded_at: string;
  note: string | null;
  recorded_by: string | null;
}

export interface Reconciliation {
  id: number;
  provider: string;
  ledger_balance: number;
  provider_balance: number;
  variance: number;
  adjusted: boolean;
  note: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface ProviderStat {
  provider: string;
  total: number;
  succeeded: number;
  cost: number;
}

export type SettingsTab = "provider" | "wallets";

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
 * Everything that configures the CAC name search — which provider powers the
 * public widget, what each call costs, the prepaid wallets and the
 * low-balance alert. Lives in a modal so the searches page itself stays a
 * clean list.
 */
export default function CacNameSearchSettings({
  onClose,
  initialTab = "provider",
  activeProvider,
  callPrices,
  byProvider,
  wallets,
  walletEntries,
  reconciliations = [],
  lowBalanceThreshold,
}: {
  onClose: () => void;
  initialTab?: SettingsTab;
  activeProvider: string;
  callPrices: Partial<Record<string, number>>;
  byProvider: ProviderStat[];
  wallets: Wallet[];
  walletEntries: WalletEntry[];
  reconciliations?: Reconciliation[];
  lowBalanceThreshold: number | null;
}) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const anyLow = wallets.some((w) => w.low);

  // ── Provider & prices ──────────────────────────────────────────────
  const [switching, setSwitching] = useState(false);
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(PROVIDERS.map((p) => [p, callPrices?.[p] !== undefined ? String(callPrices[p]) : ""]))
  );
  const [backfill, setBackfill] = useState(false);
  const [savingPrices, setSavingPrices] = useState(false);

  function setProvider(driver: Provider) {
    if (driver === activeProvider || switching) return;
    setSwitching(true);
    router.patch(route("admin.cac-name-searches.update-provider"), { driver }, { preserveScroll: true, onFinish: () => setSwitching(false) });
  }

  function savePrices() {
    if (savingPrices) return;
    setSavingPrices(true);
    router.patch(
      route("admin.cac-name-searches.update-prices"),
      { prices, backfill },
      { preserveScroll: true, onSuccess: () => setBackfill(false), onFinish: () => setSavingPrices(false) }
    );
  }

  // ── Wallets ────────────────────────────────────────────────────────
  const [fund, setFund] = useState({ provider: activeProvider, type: "topup", amount: "", funded_at: "", note: "" });
  const [funding, setFunding] = useState(false);
  const [threshold, setThreshold] = useState(lowBalanceThreshold === null ? "" : String(lowBalanceThreshold));
  const [savingThreshold, setSavingThreshold] = useState(false);

  function saveFunding() {
    if (funding || !fund.amount) return;
    setFunding(true);
    router.post(route("admin.cac-name-searches.wallet.store"), fund, {
      preserveScroll: true,
      onSuccess: () => setFund({ ...fund, amount: "", note: "" }),
      onFinish: () => setFunding(false),
    });
  }

  const [recon, setRecon] = useState({ provider: activeProvider, provider_balance: "", adjust: false, note: "" });
  const [reconciling, setReconciling] = useState(false);

  function saveReconciliation() {
    if (reconciling || recon.provider_balance === "") return;
    setReconciling(true);
    router.post(route("admin.cac-name-searches.wallet.reconcile"), recon, {
      preserveScroll: true,
      onSuccess: () => setRecon({ ...recon, provider_balance: "", note: "", adjust: false }),
      onFinish: () => setReconciling(false),
    });
  }

  function saveThreshold() {
    if (savingThreshold) return;
    setSavingThreshold(true);
    router.patch(route("admin.cac-name-searches.update-low-balance"), { threshold }, { preserveScroll: true, onFinish: () => setSavingThreshold(false) });
  }

  function removeEntry(entry: WalletEntry) {
    if (confirm(`Remove this ${providerLabel(entry.provider)} wallet entry of ${naira(entry.amount)}? The balance will be recalculated.`)) {
      router.delete(route("admin.cac-name-searches.wallet.destroy", entry.id), { preserveScroll: true });
    }
  }

  const stat = (p: string) => byProvider.find((s) => s.provider === p);

  return (
    <Modal title="Name search settings" onClose={onClose} size="wide">
      {/* Tabs */}
      <div className="mb-5 flex gap-1 rounded-xl bg-[#0A1F1C]/[0.05] p-1">
        {([
          ["provider", "Provider & prices"],
          ["wallets", "Wallets & alerts"],
        ] as [SettingsTab, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-colors md:text-[13px] ${
              tab === key ? "bg-white text-[#0A1F1C] shadow-sm" : "text-[#0A1F1C]/55 hover:text-[#0A1F1C]"
            }`}
          >
            {label}
            {key === "wallets" && anyLow && <span className="h-2 w-2 rounded-full bg-[#B3401F]" />}
          </button>
        ))}
      </div>

      {tab === "provider" && (
        <div>
          <SectionTitle
            title="Provider and price per call"
            hint="Pick which API powers the public name search (applies immediately) and what one call to each costs. The price is stamped on every new search and flows into Accounting."
          />
          <div className="grid gap-2.5 sm:grid-cols-2">
            {PROVIDERS.map((p) => {
              const active = activeProvider === p;
              const s = stat(p);
              return (
                <div
                  key={p}
                  className={`rounded-xl border p-3 transition-colors ${active ? "border-[#373461] bg-[#373461]/[0.04]" : "border-[#0A1F1C]/10"}`}
                >
                  <button
                    onClick={() => setProvider(p)}
                    disabled={switching}
                    className="flex w-full items-center justify-between gap-2 text-left disabled:opacity-60"
                  >
                    <span className="flex items-center gap-2">
                      <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${active ? "border-[#373461]" : "border-[#0A1F1C]/25"}`}>
                        {active && <span className="h-2 w-2 rounded-full bg-[#373461]" />}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#0A1F1C]">{providerLabel(p)}</span>
                    </span>
                    {active && <span className="rounded-full bg-[#373461]/10 px-2 py-0.5 text-[10px] font-semibold text-[#373461]">Active</span>}
                  </button>
                  <p className="mt-1 text-[11.5px] text-[#0A1F1C]/45">
                    {s ? `${s.succeeded}/${s.total} succeeded${s.cost > 0 ? ` · ${naira(s.cost)} spent` : ""}` : "No searches yet"}
                  </p>
                  <label className="mt-2 block">
                    <span className="text-[11.5px] text-[#0A1F1C]/50">Price per call (₦)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={prices[p]}
                      onChange={(e) => setPrices({ ...prices, [p]: e.target.value })}
                      placeholder="Not set"
                      className={`mt-1 ${INPUT}`}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-[12.5px] text-[#0A1F1C]/60">
              <input type="checkbox" checked={backfill} onChange={(e) => setBackfill(e.target.checked)} />
              Also price existing searches that have no cost yet
            </label>
            <div className="flex items-center gap-2">
              <Link
                href={route("admin.accounting.ledger", { type: "expense", q: "CAC name-search" })}
                className="rounded-lg border border-[#0A1F1C]/12 px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/5"
              >
                View in Accounting
              </Link>
              <button
                onClick={savePrices}
                disabled={savingPrices}
                className="rounded-lg bg-[#373461] px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-50"
              >
                {savingPrices ? "Saving…" : "Save prices"}
              </button>
            </div>
          </div>

        </div>
      )}

      {tab === "wallets" && (
        <div className="space-y-6">
          <div>
            <SectionTitle title="Balances" hint="Money recorded in, minus priced API calls since each provider's first entry." />
            <div className="grid gap-2.5 sm:grid-cols-2">
              {wallets.map((w) => (
                <div key={w.provider} className={`rounded-xl border px-3.5 py-3 ${w.low ? "border-[#B3401F]/30 bg-[#B3401F]/[0.04]" : "border-[#0A1F1C]/10"}`}>
                  <p className="flex items-center gap-1.5 text-[12px] text-[#0A1F1C]/55">
                    {providerLabel(w.provider)}
                    {activeProvider === w.provider && (
                      <span className="rounded-full bg-[#373461]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#373461]">Active</span>
                    )}
                  </p>
                  {w.tracking ? (
                    <>
                      <p className={`mt-0.5 text-lg font-semibold ${w.low ? "text-[#B3401F]" : "text-[#0A1F1C]"}`}>
                        {naira(w.balance)}
                        {w.low && <span className="ml-1.5 text-[10.5px] font-semibold uppercase tracking-wide">{w.balance <= 0 ? "Empty" : "Low"}</span>}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#0A1F1C]/40">
                        {naira(w.funded)} in · {naira(w.spent)} used since {w.since}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1.5 text-[12px] text-[#0A1F1C]/40">No funding recorded yet</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <SectionTitle
              title="Add funds"
              hint="Your first entry for a provider starts its tracking — if the wallet already holds money, enter that balance as a top-up dated today."
            />
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
              <select aria-label="Wallet provider" value={fund.provider} onChange={(e) => setFund({ ...fund, provider: e.target.value })} className={INPUT}>
                {PROVIDERS.map((p) => (
                  <option key={p} value={p}>{providerLabel(p)}</option>
                ))}
              </select>
              <select aria-label="Entry type" value={fund.type} onChange={(e) => setFund({ ...fund, type: e.target.value })} className={INPUT}>
                <option value="topup">Top-up</option>
                <option value="adjustment">Correction (+/−)</option>
              </select>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                aria-label="Amount"
                value={fund.amount}
                onChange={(e) => setFund({ ...fund, amount: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && saveFunding()}
                placeholder="Amount (₦)"
                className={INPUT}
              />
              <input
                type="date"
                aria-label="Date funded"
                value={fund.funded_at}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setFund({ ...fund, funded_at: e.target.value })}
                className={INPUT}
              />
              <input
                aria-label="Note"
                value={fund.note}
                onChange={(e) => setFund({ ...fund, note: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && saveFunding()}
                placeholder="Note (optional)"
                maxLength={255}
                className={`${INPUT} col-span-2 md:col-span-1`}
              />
            </div>
            <button
              onClick={saveFunding}
              disabled={funding || !fund.amount}
              className="mt-3 w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-50 md:py-2 md:text-[13.5px]"
            >
              {funding ? "Saving…" : "Add to wallet"}
            </button>
          </div>

          <div>
            <SectionTitle
              title="Reconcile with the provider"
              hint="Enter the wallet balance your provider's own dashboard shows right now. We compare it with the books (top-ups minus every priced CAC, BVN and NIN call) and keep the result."
            />
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
              <select aria-label="Reconcile provider" value={recon.provider} onChange={(e) => setRecon({ ...recon, provider: e.target.value })} className={INPUT}>
                {PROVIDERS.map((p) => (
                  <option key={p} value={p}>{providerLabel(p)}</option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                aria-label="Balance shown by the provider"
                value={recon.provider_balance}
                onChange={(e) => setRecon({ ...recon, provider_balance: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && saveReconciliation()}
                placeholder="Provider balance (₦)"
                className={INPUT}
              />
              <input
                aria-label="Reconciliation note"
                value={recon.note}
                onChange={(e) => setRecon({ ...recon, note: e.target.value })}
                placeholder="Note (optional)"
                maxLength={200}
                className={`${INPUT} col-span-2 md:col-span-1`}
              />
            </div>
            <label className="mt-2.5 flex items-start gap-2 text-[12px] text-[#0A1F1C]/60">
              <input type="checkbox" checked={recon.adjust} onChange={(e) => setRecon({ ...recon, adjust: e.target.checked })} className="mt-0.5" />
              <span>If they differ, post the difference as a correction so the books match the provider.</span>
            </label>
            <button
              onClick={saveReconciliation}
              disabled={reconciling || recon.provider_balance === ""}
              className="mt-3 w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-50 md:py-2 md:text-[13.5px]"
            >
              {reconciling ? "Reconciling…" : "Reconcile"}
            </button>

            {!!reconciliations.length && (
              <ul className="mt-3 max-h-48 divide-y divide-[#0A1F1C]/6 overflow-y-auto rounded-xl border border-[#0A1F1C]/8 px-3 text-[12.5px]">
                {reconciliations.map((r) => (
                  <li key={r.id} className="py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#0A1F1C]/60">
                        <span className="font-medium text-[#0A1F1C]/80">{providerLabel(r.provider)}</span> · {r.created_at.slice(0, 16).replace("T", " ")}
                        {r.recorded_by ? ` · ${r.recorded_by}` : ""}
                      </span>
                      <span className={`font-semibold ${r.variance === 0 ? "text-[#2D6A4F]" : "text-[#B3401F]"}`}>
                        {r.variance === 0 ? "Matched" : `${r.variance > 0 ? "Books over by " : "Books under by "}${naira(Math.abs(r.variance))}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#0A1F1C]/40">
                      Books {naira(r.ledger_balance)} · Provider {naira(r.provider_balance)}
                      {r.adjusted ? " · corrected" : ""}
                      {r.note ? ` · ${r.note}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <SectionTitle
              title="Low-balance alert"
              hint="Admins get one notification (in-app and email) when a wallet falls to this amount. Leave blank to alert only when a wallet is empty."
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                aria-label="Low-balance threshold"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveThreshold()}
                placeholder="0 (when empty)"
                className={`${INPUT} max-w-[11rem]`}
              />
              <button
                onClick={saveThreshold}
                disabled={savingThreshold}
                className="rounded-lg border border-[#0A1F1C]/12 px-4 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/5 disabled:opacity-50 md:py-2"
              >
                {savingThreshold ? "Saving…" : "Save"}
              </button>
            </div>
          </div>

          {!!walletEntries.length && (
            <div>
              <SectionTitle title="Recent entries" />
              <ul className="max-h-52 divide-y divide-[#0A1F1C]/6 overflow-y-auto rounded-xl border border-[#0A1F1C]/8 px-3 text-[12.5px]">
                {walletEntries.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0 text-[#0A1F1C]/60">
                      <span className="font-medium text-[#0A1F1C]/80">{providerLabel(e.provider)}</span> · {e.funded_at} ·{" "}
                      {e.type === "topup" ? "Top-up" : "Correction"}
                      {e.note ? ` · ${e.note}` : ""}
                      {e.recorded_by ? ` · ${e.recorded_by}` : ""}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className={`font-semibold ${e.amount < 0 ? "text-[#B3401F]" : "text-[#2D6A4F]"}`}>
                        {e.amount < 0 ? "−" : "+"}{naira(Math.abs(e.amount))}
                      </span>
                      <button onClick={() => removeEntry(e)} className="text-[11.5px] font-medium text-[#B3401F] hover:underline">Remove</button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
