import { Head, Link, router } from "@inertiajs/react";
import React, { useState } from "react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import { Banknote, CheckCircle2, ChevronRight, FileClock, Landmark, ReceiptText, Wallet } from "lucide-react";

// ---------------------------------------------------------------------
// Types — mirror App\Http\Controllers\Admin\VendorEarningsController::index().
// ---------------------------------------------------------------------
type Confirmation = "pending" | "confirmed" | "disputed";
type Tone = "green" | "gold" | "red" | "gray" | "blue";

interface Totals {
  in_review_count: number;
  in_review_amount: number;
  invoiced_amount: number;
  paid_amount: number;
  outstanding_amount: number;
}

interface Payment {
  id: number;
  reference: string | null;
  amount: number;
  method: string | null;
  transaction_ref: string | null;
  paid_at: string | null;
  note: string | null;
  has_receipt: boolean;
  receipt_original_name: string | null;
  confirmation_status: Confirmation;
  confirmation_notes: string | null;
  confirmed_at: string | null;
  job_reference: string | null;
  job_url: string | null;
}

interface Invoice {
  id: number;
  url: string;
  reference: string;
  client_name: string | null;
  service_name: string | null;
  invoice_status: "submitted" | "approved";
  quoted_amount: number | null;
  amount_paid: number;
  outstanding: number | null;
}

interface Payout {
  bank_name: string | null;
  account_name: string | null;
  account_last4: string;
}

interface Props {
  totals: Totals;
  counts: { all: number; pending: number; confirmed: number; disputed: number };
  payments: Payment[];
  invoices: Invoice[];
  payout: Payout | null;
}

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------
const CONFIRMATION_LABEL: Record<Confirmation, string> = {
  pending: "Awaiting your confirmation",
  confirmed: "Confirmed",
  disputed: "Issue raised",
};
const CONFIRMATION_TONE: Record<Confirmation, Tone> = { pending: "gold", confirmed: "green", disputed: "red" };

const METHOD_LABEL: Record<string, string> = {
  bank_transfer: "Bank transfer",
  cash: "Cash",
  cheque: "Cheque",
  mobile_money: "Mobile money",
  other: "Other",
};

type Filter = "all" | Confirmation;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "To confirm" },
  { key: "confirmed", label: "Confirmed" },
  { key: "disputed", label: "Issue raised" },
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
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function StatCard({
  icon: Icon,
  label,
  value,
  sublabel,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sublabel?: string;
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
          <div className="truncate text-lg font-semibold leading-none text-[#0A1F1C] md:text-[22px]">{value}</div>
          <div className="mt-1 truncate text-[11px] text-[#0A1F1C]/45 md:text-[12px]">{label}</div>
        </div>
      </div>
      {sublabel && <div className="mt-2 line-clamp-2 text-[10.5px] leading-snug text-[#0A1F1C]/35 md:text-[11px]">{sublabel}</div>}
      <div
        className="-mx-3 -mb-3 mt-3 h-1 md:-mx-4 md:-mb-4"
        style={{ background: `linear-gradient(90deg, ${accent}, ${tint(accent, 0.15)})` }}
      />
    </div>
  );
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5">
      <div className="mb-3 md:mb-4">
        <div className="text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{title}</div>
        {subtitle && <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/45 md:text-[12px]">{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------
// Vendor's own money overview. Read-only apart from confirming / raising
// an issue on a payment, which reuse the same routes as the job detail page
// (VendorPaymentController::confirm / dispute — ownership re-checked there).
export default function VendorPayments({
  totals = { in_review_count: 0, in_review_amount: 0, invoiced_amount: 0, paid_amount: 0, outstanding_amount: 0 },
  counts = { all: 0, pending: 0, confirmed: 0, disputed: 0 },
  payments = [],
  invoices = [],
  payout = null,
}: Partial<Props>) {
  const [filter, setFilter] = useState<Filter>("all");

  const shown = filter === "all" ? payments : payments.filter((p) => p.confirmation_status === filter);

  function confirmPayment(id: number) {
    router.patch(route("admin.vendor-payments.confirm", id), {}, { preserveScroll: true });
  }

  function disputePayment(id: number) {
    const confirmation_notes = window.prompt(
      "What's wrong with this payment? (e.g. the money hasn't arrived, or the amount is short)"
    );
    if (!confirmation_notes) return;
    router.patch(route("admin.vendor-payments.dispute", id), { confirmation_notes }, { preserveScroll: true });
  }

  return (
    <>
      <Head title="My Payments" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Payments</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Your invoices, what&apos;s been paid, and what&apos;s still owed — across all your jobs.
        </p>
      </div>

      {/* Summary */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <StatCard
          icon={ReceiptText}
          label="Approved invoices"
          value={money(totals.invoiced_amount)}
          sublabel="Total you're due to be paid"
          accent="#373461"
        />
        <StatCard icon={Banknote} label="Paid to date" value={money(totals.paid_amount)} accent="#0B6E4F" />
        <StatCard
          icon={Wallet}
          label="Outstanding"
          value={money(totals.outstanding_amount)}
          sublabel="Approved, not yet fully paid"
          accent={totals.outstanding_amount > 0 ? "#1D4ED8" : "#0B6E4F"}
        />
        <StatCard
          icon={FileClock}
          label="Awaiting approval"
          value={money(totals.in_review_amount)}
          sublabel={`${totals.in_review_count} invoice${totals.in_review_count === 1 ? "" : "s"} in review`}
          accent="#C9A227"
        />
      </div>

      {/* Payout account */}
      <div className="mb-4 md:mb-5">
        {payout ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: tint("#373461", 0.12) }}>
                <Landmark size={15} style={{ color: "#373461" }} />
              </span>
              <div className="min-w-0 text-[12.5px]">
                <div className="truncate font-semibold text-[#0A1F1C]">
                  {payout.bank_name} · •••• {payout.account_last4}
                </div>
                {payout.account_name && <div className="truncate text-[11.5px] text-[#0A1F1C]/45">{payout.account_name}</div>}
              </div>
            </div>
            <Link href={route("admin.vendor.profile.edit")} className="shrink-0 text-[12px] font-semibold text-[#373461] hover:underline">
              Change
            </Link>
          </div>
        ) : (
          <Link
            href={route("admin.vendor.profile.edit")}
            className="flex items-center gap-2.5 rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[12.5px] font-medium text-[#8A6D1D] transition hover:brightness-95"
          >
            <Landmark size={16} className="shrink-0" />
            Add your bank details so admin knows where to pay you.
          </Link>
        )}
      </div>

      {/* Payments */}
      <div className="mb-4 md:mb-5">
        <SectionCard
          title="Payments received"
          subtitle={
            counts.pending > 0
              ? `${counts.pending} waiting for you to confirm the money landed`
              : "Payments admin records against your approved invoices"
          }
        >
          <div className="-mx-3.5 mb-3 overflow-x-auto px-3.5 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-1.5 md:w-auto md:flex-wrap">
              {FILTERS.map((f) => {
                const active = filter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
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
                      {counts[f.key]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {counts.all === 0 ? (
            <div className="rounded-xl bg-[#0A1F1C]/[0.03] px-4 py-8 text-center">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: tint("#373461", 0.1) }}>
                <Banknote size={18} style={{ color: "#373461" }} />
              </span>
              <div className="mt-3 text-[13px] font-semibold text-[#0A1F1C]">No payments yet</div>
              <div className="mx-auto mt-1 max-w-sm text-[12px] leading-snug text-[#0A1F1C]/45">
                Once an invoice is approved and admin pays it, the payment shows up here.
              </div>
            </div>
          ) : shown.length === 0 ? (
            <div className="rounded-xl bg-[#0A1F1C]/[0.03] px-4 py-6 text-center text-[12.5px] text-[#0A1F1C]/45">
              No payments in this view.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {shown.map((p) => (
                <li key={p.id} title={p.confirmation_status === "pending" ? "Confirm this payment" : undefined} className={`rounded-xl border border-[#0A1F1C]/8 p-3 md:p-3.5 ${p.confirmation_status === "pending" ? "border-[#B3401F]/30! hover:border-[#B3401F]/30! shadow-[inset_4px_0_0_#B3401F]" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[#0A1F1C]">{money(p.amount)}</div>
                      <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/45">
                        {[p.reference, p.method ? METHOD_LABEL[p.method] ?? p.method : null, formatDate(p.paid_at), p.transaction_ref]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {p.job_reference && (
                        <div className="mt-1 text-[11.5px] text-[#0A1F1C]/50">
                          For{" "}
                          {p.job_url ? (
                            <Link href={p.job_url} className="font-semibold text-[#373461] hover:underline">
                              {p.job_reference}
                            </Link>
                          ) : (
                            p.job_reference
                          )}
                        </div>
                      )}
                    </div>
                    <StatusBadge label={CONFIRMATION_LABEL[p.confirmation_status]} tone={CONFIRMATION_TONE[p.confirmation_status]} />
                  </div>

                  {p.note && <p className="mt-2 text-[12.5px] text-[#0A1F1C]/70">{p.note}</p>}

                  {p.confirmation_status === "disputed" && p.confirmation_notes && (
                    <p className="mt-2 text-[12.5px] text-[#B3401F]">You said: {p.confirmation_notes}</p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {p.has_receipt ? (
                      <a
                        href={route("admin.vendor-payments.receipt", p.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-[#373461]/25 px-3 py-1.5 text-[12.5px] font-semibold text-[#373461] hover:bg-[#373461]/5"
                      >
                        View {p.receipt_original_name ? "receipt" : "payment certificate"}
                      </a>
                    ) : (
                      <span className="text-[12px] text-[#0A1F1C]/35">No receipt attached yet</span>
                    )}

                    {p.confirmation_status !== "confirmed" && (
                      <button
                        type="button"
                        onClick={() => confirmPayment(p.id)}
                        className="rounded-lg bg-[#0B6E4F] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                      >
                        Confirm I received this
                      </button>
                    )}

                    {p.confirmation_status !== "disputed" && (
                      <button
                        type="button"
                        onClick={() => disputePayment(p.id)}
                        className="rounded-lg border border-[#B3401F]/30 px-3 py-1.5 text-[12.5px] font-semibold text-[#B3401F]"
                      >
                        Raise an issue
                      </button>
                    )}

                    {p.confirmed_at && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] text-[#0A1F1C]/40">
                        <CheckCircle2 size={12} /> Confirmed {formatDate(p.confirmed_at)}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {counts.all > payments.length && (
            <div className="mt-3 text-[11.5px] text-[#0A1F1C]/40">
              Showing your {payments.length} most recent of {counts.all} payments.
            </div>
          )}
        </SectionCard>
      </div>

      {/* Invoices & balances */}
      <SectionCard title="Invoices &amp; balances" subtitle="Submitted and approved invoices, job by job">
        {invoices.length === 0 ? (
          <div className="rounded-xl bg-[#0A1F1C]/[0.03] px-4 py-6 text-center text-[12.5px] text-[#0A1F1C]/45">
            No invoices submitted yet. Submit one from a job&apos;s detail page.
          </div>
        ) : (
          <div className="space-y-2">
            {invoices.map((inv) => {
              const pct =
                inv.invoice_status === "approved" && inv.quoted_amount
                  ? Math.min(100, Math.round((inv.amount_paid / inv.quoted_amount) * 100))
                  : 0;
              return (
                <Link
                  key={inv.id}
                  href={inv.url}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-[#0A1F1C]/8 p-3 transition hover:border-[#0A1F1C]/20 hover:shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-[#0A1F1C]">{inv.reference}</span>
                      <StatusBadge
                        label={inv.invoice_status === "approved" ? "Approved" : "In review"}
                        tone={inv.invoice_status === "approved" ? "green" : "gold"}
                      />
                    </div>
                    <div className="mt-0.5 truncate text-[11.5px] text-[#0A1F1C]/45">
                      {[inv.client_name, inv.service_name].filter(Boolean).join(" · ") || "—"}
                    </div>
                    {inv.invoice_status === "approved" && (
                      <div className="mt-1.5 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-[#0A1F1C]/6">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(4, pct)}%`, background: pct >= 100 ? "#0B6E4F" : "#C9A227" }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[13px] font-semibold text-[#0A1F1C]">{money(inv.quoted_amount)}</div>
                    {inv.invoice_status === "approved" && (
                      <div className="text-[11px] text-[#0A1F1C]/45">
                        {money(inv.amount_paid)} paid{inv.outstanding ? ` · ${money(inv.outstanding)} to go` : ""}
                      </div>
                    )}
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-[#0A1F1C]/25 transition group-hover:text-[#0A1F1C]/50" />
                </Link>
              );
            })}
          </div>
        )}
      </SectionCard>
    </>
  );
}

VendorPayments.layout = {
  breadcrumbs: [{ title: "My payments", href: "/admin/my-payments" }],
};
