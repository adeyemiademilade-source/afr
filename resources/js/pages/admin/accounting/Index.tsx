import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";
import { AlertTriangle } from "lucide-react";
import StatusBadge from "@/components/admin/status-badge";
import { DateRangeFilter, StatCard, TYPE_LABEL, TYPE_TONE, methodLabel, naira } from "@/components/admin/accounting/shared";

type Summary = {
  range: { from: string; to: string };
  totals: Record<string, number | null>;
  counts: Record<string, number>;
  series: { month: string; label: string; income: number; costs: number; profit: number }[];
  expense_categories: { category: string; label: string; amount: number; share: number }[];
  receivables: { amount: number; count: number };
  payables: { amount: number; count: number };
};

export default function Index({ summary, recent, filters }: { summary: Summary; recent: any[]; filters: { from: string; to: string } }) {
  const t = summary.totals as Record<string, number>;
  const profit = t.net_profit;
  const peak = Math.max(1, ...summary.series.flatMap((m) => [m.income, m.costs]));

  return (
    <>
      <Head title="Accounting" />

      <div className="mb-3 flex flex-wrap items-end justify-between gap-3 md:mb-5">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Accounting</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Money in, money out and what is left — from client payments, vendor payouts and expenses.
          </p>
        </div>
        <DateRangeFilter routeName="admin.accounting.index" filters={filters} />
      </div>

      {summary.counts.disputed_vendor_payments > 0 && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-[#B3401F]/20 bg-[#FBEEE9] px-3 py-2.5 text-[12.5px] text-[#B3401F] md:text-[13px]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {summary.counts.disputed_vendor_payments} vendor payout{summary.counts.disputed_vendor_payments === 1 ? " is" : "s are"} disputed
            by the vendor. They still count as money out here until sorted.{" "}
            <Link href={route("admin.accounting.ledger", { ...filters, type: "vendor" })} className="font-semibold underline">Review</Link>
          </span>
        </div>
      )}

      <div className="mb-2 grid grid-cols-2 gap-2 md:mb-3 md:grid-cols-4 md:gap-3">
        <StatCard label="Net income" value={naira(t.net_income)} hint={`${naira(t.gross_income)} received`} />
        <StatCard label="Vendor payouts" value={naira(t.vendor_costs)} hint={`${summary.counts.vendor} payment${summary.counts.vendor === 1 ? "" : "s"}`} />
        <StatCard label="Expenses" value={naira(t.expenses)} hint={`${summary.counts.expense} recorded`} />
        <StatCard
          label="Net profit"
          value={naira(profit)}
          tone={profit > 0 ? "good" : profit < 0 ? "bad" : "default"}
          hint={summary.totals.margin == null ? undefined : `${summary.totals.margin}% margin`}
        />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:grid-cols-4 md:gap-3">
        <StatCard label="Gross income" value={naira(t.gross_income)} hint={`${summary.counts.income} payment${summary.counts.income === 1 ? "" : "s"}`} />
        <StatCard label="Refunds" value={naira(t.refunds)} hint={`${summary.counts.refund} refund${summary.counts.refund === 1 ? "" : "s"}`} />
        <StatCard label="Owed by clients" value={naira(summary.receivables.amount)} hint={`${summary.receivables.count} unpaid order${summary.receivables.count === 1 ? "" : "s"} · today`} />
        <StatCard label="Owed to vendors" value={naira(summary.payables.amount)} hint={`${summary.payables.count} approved invoice${summary.payables.count === 1 ? "" : "s"} · today`} />
      </div>

      <div className="mb-4 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:mb-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-[14px] font-semibold md:text-base">Income vs costs</h2>
          <div className="flex items-center gap-3 text-[11.5px] text-[#0A1F1C]/55">
            <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#373461]" /> Net income</span>
            <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#D4A954]" /> Vendor payouts + expenses</span>
          </div>
        </div>

        {summary.series.every((m) => m.income === 0 && m.costs === 0) ? (
          <p className="py-8 text-center text-[13px] text-[#0A1F1C]/45">No money moved in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="flex h-44 min-w-full items-end gap-2" style={{ minWidth: `${summary.series.length * 44}px` }}>
              {summary.series.map((m) => (
                <div key={m.month} className="flex min-w-[36px] flex-1 flex-col items-center gap-1" title={`${m.label}\nNet income ${naira(m.income)}\nCosts ${naira(m.costs)}\nProfit ${naira(m.profit)}`}>
                  <div className="flex h-36 w-full items-end justify-center gap-1">
                    <div className="w-1/2 max-w-[18px] rounded-t bg-[#373461]" style={{ height: `${Math.max(0, (m.income / peak) * 100)}%` }} />
                    <div className="w-1/2 max-w-[18px] rounded-t bg-[#D4A954]" style={{ height: `${Math.max(0, (m.costs / peak) * 100)}%` }} />
                  </div>
                  <span className="text-[10.5px] text-[#0A1F1C]/50">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:gap-5">
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-[14px] font-semibold md:text-base">Expenses by category</h2>
            <Link href={route("admin.accounting.expenses.index", filters)} className="text-[12px] font-semibold text-[#373461] hover:underline">Manage</Link>
          </div>
          {summary.expense_categories.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-[#0A1F1C]/45">No expenses recorded in this period.</p>
          ) : (
            <ul className="space-y-3">
              {summary.expense_categories.map((c) => (
                <li key={c.category}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-[12.5px]">
                    <span className="truncate">{c.label}</span>
                    <span className="shrink-0 text-[#0A1F1C]/60">{naira(c.amount)} · {c.share}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#0A1F1C]/[0.06]">
                    <div className="h-full rounded-full bg-[#373461]" style={{ width: `${Math.min(100, c.share)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-[14px] font-semibold md:text-base">Latest activity</h2>
            <Link href={route("admin.accounting.ledger", filters)} className="text-[12px] font-semibold text-[#373461] hover:underline">Full ledger</Link>
          </div>
          {recent.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-[#0A1F1C]/45">Nothing in this period.</p>
          ) : (
            <ul className="divide-y divide-[#0A1F1C]/6">
              {recent.map((e) => (
                <li key={`${e.source}-${e.source_id}-${e.type}`} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{e.description}</p>
                    <p className="truncate text-[11.5px] text-[#0A1F1C]/50">
                      {e.date} · {e.reference}{e.party ? ` · ${e.party}` : ""} · <span className="capitalize">{methodLabel(e.method)}</span>
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`text-[13px] font-semibold ${e.direction === "in" ? "text-[#2D6A4F]" : "text-[#0A1F1C]"}`}>
                      {e.direction === "in" ? "+" : "−"}{naira(e.amount)}
                    </p>
                    <StatusBadge label={TYPE_LABEL[e.type]} tone={TYPE_TONE[e.type]} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <p className="mt-4 text-[11.5px] leading-snug text-[#0A1F1C]/45">
        Figures are on a cash basis: each amount falls on the day the money moved (payment confirmed, refund returned, payout or expense dated).
        “Owed” figures are as of today and ignore the period.
      </p>
    </>
  );
}

Index.layout = {
  breadcrumbs: [{ title: "Accounting", href: "/admin/accounting" }],
};
