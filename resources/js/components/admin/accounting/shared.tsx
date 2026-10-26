import { router } from "@inertiajs/react";
import { route } from "ziggy-js";

/** ₦1,234.50 — always two decimals; negatives read -₦1,234.50. */
export function naira(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  const body = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? "-" : ""}₦${body}`;
}

export const fieldClass =
  "w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#373461] focus:ring-1 focus:ring-[#373461]/20";

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "good" | "bad";
}) {
  const color = tone === "good" ? "text-[#2D6A4F]" : tone === "bad" ? "text-[#B3401F]" : "text-[#0A1F1C]";

  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:p-4">
      <p className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</p>
      <p className={`mt-0.5 truncate font-serif text-[15px] font-semibold md:mt-1 md:text-xl ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-[#0A1F1C]/45">{hint}</p>}
    </div>
  );
}

// ---- date range ----------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");
/** Local-time YYYY-MM-DD (toISOString would shift the day for anyone east/west of UTC). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function presets(): { key: string; label: string; from: string; to: string }[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const q = Math.floor(m / 3) * 3;

  return [
    { key: "month", label: "This month", from: ymd(new Date(y, m, 1)), to: ymd(now) },
    { key: "last-month", label: "Last month", from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) },
    { key: "quarter", label: "This quarter", from: ymd(new Date(y, q, 1)), to: ymd(now) },
    { key: "year", label: "This year", from: ymd(new Date(y, 0, 1)), to: ymd(now) },
    { key: "last-year", label: "Last year", from: ymd(new Date(y - 1, 0, 1)), to: ymd(new Date(y - 1, 11, 31)) },
    { key: "all", label: "All time", from: "2000-01-01", to: ymd(now) },
  ];
}

/**
 * From/to date inputs plus quick presets. Re-visits `routeName` with the
 * other filters (type, search…) kept and the page reset to 1.
 */
export function DateRangeFilter({
  routeName,
  filters,
}: {
  routeName: string;
  filters: Record<string, string>;
}) {
  const all = presets();
  const active = all.find((p) => p.from === filters.from && p.to === filters.to)?.key ?? "custom";

  function go(next: Record<string, string>) {
    const query = Object.fromEntries(Object.entries({ ...filters, ...next }).filter(([, v]) => v !== "" && v != null));
    router.get(route(routeName), query, { preserveState: true, preserveScroll: true, replace: true });
  }

  const input =
    "rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:px-3 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={active}
        onChange={(e) => {
          const p = all.find((x) => x.key === e.target.value);
          if (p) go({ from: p.from, to: p.to });
        }}
        className={input}
        aria-label="Period"
      >
        {active === "custom" && <option value="custom">Custom range</option>}
        {all.map((p) => (
          <option key={p.key} value={p.key}>{p.label}</option>
        ))}
      </select>
      <input type="date" value={filters.from} max={filters.to} onChange={(e) => e.target.value && go({ from: e.target.value })} className={input} aria-label="From" />
      <span className="text-[12px] text-[#0A1F1C]/40">to</span>
      <input type="date" value={filters.to} min={filters.from} onChange={(e) => e.target.value && go({ to: e.target.value })} className={input} aria-label="To" />
    </div>
  );
}

export const TYPE_LABEL: Record<string, string> = {
  income: "Income",
  refund: "Refund",
  vendor: "Vendor payout",
  expense: "Expense",
};

export const TYPE_TONE: Record<string, string> = {
  income: "green",
  refund: "gold",
  vendor: "blue",
  expense: "gray",
};

export const methodLabel = (m?: string | null) => (m ? m.replace(/_/g, " ") : "—");
