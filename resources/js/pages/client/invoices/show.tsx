import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { useState } from "react";
import { route } from "ziggy-js";
import { CheckCircle2, Clock, CreditCard, Download, Landmark, Loader2 } from "lucide-react";
import { formatBase } from "@/lib/currency";
import { formatDate, humanize } from "@/lib/order-status";
import type { PaymentRecord } from "@/components/client/order-payment-card";

// Mirrors App\Support\InvoicePayments — the server decides what can be paid
// and for how much; this page only draws it.
type Charge = { subtotal: number; vat_rate: number; vat: number; fee: number; total: number; fee_passed: boolean };

type Unit = {
  kind: "bundle" | "order";
  type: "engagement" | "service-order";
  id: number;
  reference: string;
  title: string;
  items: { reference: string; name: string; amount: number | null }[];
  billing: { subtotal: number; vat_rate: number; vat: number; total: number; paid: number; balance: number } | null;
  state: "paid" | "cancelled" | "awaiting_quote" | "awaiting_confirmation" | "processing" | "payable";
  can_pay: boolean;
  last_failed: boolean;
  charges: { card: Charge; transfer: Charge } | null;
  payments: PaymentRecord[];
};

type Invoice = {
  reference: string;
  client_name: string;
  issued_at: string | null;
  units: Unit[];
  totals: { total: number; paid: number; balance: number };
};

type Bank = { name: string; account_name: string; account_number: string } | null;

const PAYMENT_TONE: Record<string, string> = {
  success: "text-[#1F7A4D]",
  pending: "text-[#8A6D1D]",
  failed: "text-[#B3401F]",
  refunded: "text-[#0A1F1C]/55",
};

function providerLabel(provider: string): string {
  if (provider === "paystack") return "Card";
  if (provider === "bank_transfer") return "Bank transfer";
  return humanize(provider);
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "border-t border-[#0A1F1C]/10 pt-1 font-semibold text-[#0A1F1C]" : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function UnitCard({ unit, reference, bank }: { unit: Unit; reference: string; bank: Bank }) {
  const { chargePolicy } = usePage().props as { chargePolicy?: { vat_label?: string } };
  const vatLabel = chargePolicy?.vat_label || "VAT";
  const [busy, setBusy] = useState(false);
  const [fileKey, setFileKey] = useState(0);
  const [showTransfer, setShowTransfer] = useState(false);
  const transfer = useForm<{ unit_type: string; unit_id: number; transaction_ref: string; proof: File | null }>({
    unit_type: unit.type,
    unit_id: unit.id,
    transaction_ref: "",
    proof: null,
  });

  const b = unit.billing;
  const part = !!b && b.paid > 0;
  const pendingTransfer = unit.payments.find((p) => p.status === "pending" && p.provider !== "paystack");
  const card = unit.charges?.card;
  const bankTransfer = unit.charges?.transfer;
  const cardLabel = formatBase(card?.total ?? b?.balance ?? 0);
  const transferLabel = formatBase(bankTransfer?.total ?? b?.balance ?? 0);

  function payOnline() {
    router.post(
      route("portal.invoices.pay.online", reference),
      { unit_type: unit.type, unit_id: unit.id },
      { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) },
    );
  }

  function submitTransfer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    transfer.post(route("portal.invoices.pay.transfer", reference), {
      preserveScroll: true,
      forceFormData: true,
      onSuccess: () => {
        transfer.reset("transaction_ref", "proof");
        setFileKey((k) => k + 1);
        setShowTransfer(false);
      },
    });
  }

  return (
    <section className="rounded-2xl border border-[#0A1F1C]/15 bg-white p-4 shadow-sm shadow-[#373461]/10 md:p-6">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-[#0A1F1C]">{unit.title}</h2>
          <div className="text-[12px] text-[#0A1F1C]/55">
            {unit.kind === "bundle" ? `Bundle ${unit.reference}` : `Order ${unit.reference}`}
          </div>
        </div>
        {unit.state === "paid" && (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1F7A4D]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Paid
          </span>
        )}
        {unit.state === "awaiting_confirmation" && (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#8A6D1D]">
            <Clock className="h-4 w-4" aria-hidden="true" /> Awaiting confirmation
          </span>
        )}
        {unit.can_pay && b && (
          <span className="text-[13px] font-semibold text-[#B3401F]">{formatBase(card?.total ?? b.balance)} due</span>
        )}
      </div>

      {/* Every service in the unit, with its price. */}
      <ul className="divide-y divide-[#0A1F1C]/10 rounded-xl border border-[#0A1F1C]/10">
        {unit.items.map((item) => (
          <li key={item.reference} className="flex items-center justify-between gap-3 px-3 py-2 text-[13.5px]">
            <div>
              <div className="text-[#0A1F1C]">{item.name}</div>
              <div className="text-[11.5px] text-[#0A1F1C]/45">{item.reference}</div>
            </div>
            <div className="shrink-0 font-medium text-[#0A1F1C]">{item.amount == null ? "Price on quote" : formatBase(item.amount)}</div>
          </li>
        ))}
      </ul>

      {b && (
        <dl className="mt-3 space-y-1 rounded-lg bg-[#0A1F1C]/[0.03] px-3 py-2 text-[13px] text-[#0A1F1C]/80">
          <Row label={unit.kind === "bundle" ? "Bundle subtotal" : "Subtotal"} value={formatBase(b.subtotal)} />
          {b.vat > 0 && <Row label={`${vatLabel} (${b.vat_rate}%)`} value={formatBase(b.vat)} />}
          <Row label={unit.kind === "bundle" ? "Bundle total" : "Total"} value={formatBase(b.total)} strong />
          {part && <Row label="Already paid" value={`− ${formatBase(b.paid)}`} />}
          {part && <Row label="Balance due" value={formatBase(b.balance)} strong />}
        </dl>
      )}

      {unit.state === "awaiting_quote" && (
        <p className="mt-3 text-[13.5px] text-[#0A1F1C]/75">
          Part of this is priced after assessment. We'll confirm the exact price here shortly — you can pay once it's set.
        </p>
      )}
      {unit.state === "cancelled" && <p className="mt-3 text-[13.5px] text-[#0A1F1C]/75">This was cancelled, so there's nothing to pay.</p>}
      {unit.state === "paid" && <p className="mt-3 text-[13.5px] text-[#0A1F1C]/75">Payment received — thank you.</p>}

      {unit.state === "awaiting_confirmation" && (
        <div className="mt-3">
          <p className="text-[14px] font-semibold text-[#8A6D1D]">We're confirming your transfer</p>
          <p className="mt-1 text-[13.5px] text-[#0A1F1C]/75">
            We'll email your receipt once it's confirmed
            {pendingTransfer?.submitted_ref ? ` — reference submitted: ${pendingTransfer.submitted_ref}` : "."}
          </p>
          {pendingTransfer?.has_proof && (
            <a
              href={route("portal.payments.proof", pendingTransfer.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block text-[13px] font-semibold text-[#0A1F1C]/75 hover:text-[#0A1F1C] hover:underline"
            >
              View the proof of payment you uploaded
            </a>
          )}
        </div>
      )}

      {unit.can_pay && card && bankTransfer && (
        <div className="mt-4 space-y-3">
          {unit.state === "processing" && (
            <p className="text-[13.5px] text-[#8A6D1D]">You started a card payment that wasn't completed. You can start it again below.</p>
          )}
          {unit.last_failed && <p className="text-[13.5px] text-[#B3401F]">Your last payment attempt didn't go through. You can try again.</p>}

          {(card.vat > 0 || card.fee > 0) && (
            <dl className="space-y-1 rounded-lg bg-[#0A1F1C]/[0.03] px-3 py-2 text-[13px] text-[#0A1F1C]/80">
              <Row label={part ? "Balance" : "Amount"} value={formatBase(card.subtotal)} />
              {card.vat > 0 && <Row label={`${vatLabel} (${card.vat_rate}%)`} value={formatBase(card.vat)} />}
              {card.fee > 0 && <Row label="Card processing fee" value={formatBase(card.fee)} />}
              <Row label="Total by card" value={cardLabel} strong />
              {card.fee > 0 && bankTransfer.total < card.total && (
                <div className="pt-1 text-[12px] text-[#0A1F1C]/55">Paying by bank transfer is {transferLabel} — no processing fee.</div>
              )}
            </dl>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={payOnline}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#373461] py-2.5 text-[14.5px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{busy ? "Redirecting…" : unit.state === "processing" || unit.last_failed ? `Retry card payment · ${cardLabel}` : `Pay ${cardLabel} online`}</span>
          </button>

          {bank && (
            <>
              <div className="text-center text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">or pay by bank transfer</div>
              {!showTransfer ? (
                <button
                  type="button"
                  onClick={() => setShowTransfer(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F1C]/8 py-2 text-[14.5px] font-semibold text-[#0A1F1C]"
                >
                  <Landmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Pay {transferLabel} by bank transfer</span>
                </button>
              ) : (
                <form onSubmit={submitTransfer} className="space-y-2">
                  <div className="rounded-lg bg-[#0A1F1C]/[0.03] px-3 py-2 text-[13.5px] text-[#0A1F1C]/85">
                    <div>
                      Transfer {transferLabel} to <span className="font-semibold">{bank.name}</span>
                    </div>
                    <div>
                      {bank.account_name} · <span className="font-semibold">{bank.account_number}</span>
                    </div>
                    <div className="mt-1 text-[12px] text-[#0A1F1C]/55">Use {reference} as the transfer narration.</div>
                  </div>
                  <input
                    placeholder="Transaction reference"
                    value={transfer.data.transaction_ref}
                    onChange={(e) => transfer.setData("transaction_ref", e.target.value)}
                    className="w-full rounded-lg border border-[#0A1F1C]/20 px-3 py-2 text-[14.5px] outline-none focus:border-blue-500"
                  />
                  {transfer.errors.transaction_ref && <p className="text-[13px] text-[#B3401F]">{transfer.errors.transaction_ref}</p>}
                  <label className="block text-[13px] font-semibold text-[#0A1F1C]/80">
                    Proof of payment <span className="text-[#B3401F]">*</span>
                    <input
                      key={fileKey}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={(e) => transfer.setData("proof", e.target.files?.[0] ?? null)}
                      className="mt-1 block w-full text-[13px] font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-[#0A1F1C]/8 file:px-3 file:py-1.5 file:text-[13px] file:font-semibold"
                    />
                    <span className="mt-0.5 block text-[12px] font-normal text-[#0A1F1C]/60">
                      Your bank receipt or a screenshot of the transfer — PDF, JPG or PNG, up to 10 MB.
                    </span>
                  </label>
                  {transfer.errors.proof && <p className="text-[13px] text-[#B3401F]">{transfer.errors.proof}</p>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTransfer(false)}
                      className="rounded-xl border border-[#0A1F1C]/15 px-4 py-2 text-[14px] font-semibold text-[#0A1F1C]/70"
                    >
                      Cancel
                    </button>
                    <button
                      disabled={transfer.processing || !transfer.data.transaction_ref || !transfer.data.proof}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0A1F1C]/8 py-2 text-[14.5px] font-semibold text-[#0A1F1C] disabled:opacity-50"
                    >
                      {transfer.processing ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : <Landmark className="h-4 w-4 shrink-0" aria-hidden="true" />}
                      <span>{transfer.processing ? "Submitting…" : "I've made the transfer"}</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {unit.payments.length > 0 && (
        <div className="mt-5 border-t border-[#0A1F1C]/15 pt-4">
          <div className="mb-2 text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">Payments</div>
          <ul className="space-y-2">
            {unit.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px] md:text-[13.5px]">
                <div className="text-[#0A1F1C]/85">
                  {formatDate(p.paid_at ?? p.created_at)} · {providerLabel(p.provider)} · {formatBase(p.amount)}
                </div>
                <div className="flex items-center gap-3">
                  {p.has_proof && (
                    <a href={route("portal.payments.proof", p.id)} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0A1F1C]/75 hover:underline">
                      View proof
                    </a>
                  )}
                  {p.status === "success" && (
                    <a href={route("portal.payments.invoice.download", p.id)} className="inline-flex items-center gap-1.5 font-semibold text-[#0A1F1C]/75 hover:underline">
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Receipt
                    </a>
                  )}
                  <span className={`font-semibold ${PAYMENT_TONE[p.status] ?? "text-[#0A1F1C]/55"}`}>{humanize(p.status)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function InvoiceShow({ invoice, bank, ordersUrl }: { invoice: Invoice; bank: Bank; ordersUrl: string }) {
  const { errors, flash } = usePage().props as unknown as {
    errors?: Record<string, string>;
    flash?: { status?: string | null; error?: string | null };
  };
  const unpaidUnits = invoice.units.filter((u) => u.can_pay).length;
  const settled = invoice.totals.balance <= 0 && invoice.units.every((u) => u.state === "paid" || u.state === "cancelled");

  return (
    <>
      <Head title={`Invoice ${invoice.reference}`} />

      <div className="mx-auto w-full max-w-3xl space-y-4 md:space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-[20px] font-bold text-[#0A1F1C]">Invoice {invoice.reference}</h1>
            <p className="text-[13px] text-[#0A1F1C]/60">
              {invoice.client_name}
              {invoice.issued_at ? ` · issued ${formatDate(invoice.issued_at)}` : ""}
            </p>
          </div>
          <Link href={ordersUrl} className="text-[13px] font-semibold text-[#373461] hover:underline">
            Back to My Orders
          </Link>
        </div>

        {flash?.status && <p className="rounded-lg bg-[#E8F5EE] px-3 py-2 text-[13.5px] text-[#1F7A4D]">{flash.status}</p>}
        {(errors?.payment || flash?.error) && (
          <p className="rounded-lg bg-[#FBEEE9] px-3 py-2 text-[13.5px] text-[#B3401F]">{errors?.payment ?? flash?.error}</p>
        )}

        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#0A1F1C]/15 bg-white p-4 text-center shadow-sm shadow-[#373461]/10">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/55">Invoice total</div>
            <div className="text-[16px] font-semibold text-[#0A1F1C]">{formatBase(invoice.totals.total)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/55">Paid</div>
            <div className="text-[16px] font-semibold text-[#1F7A4D]">{formatBase(invoice.totals.paid)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/55">{settled ? "Status" : "Balance due"}</div>
            <div className={`text-[16px] font-semibold ${settled ? "text-[#1F7A4D]" : "text-[#B3401F]"}`}>
              {settled ? "Paid in full" : formatBase(invoice.totals.balance)}
            </div>
          </div>
        </div>

        {unpaidUnits > 1 && (
          <p className="text-[13px] text-[#0A1F1C]/65">This invoice covers {unpaidUnits} items — each is paid separately below.</p>
        )}

        {invoice.units.map((unit) => (
          <UnitCard key={`${unit.type}-${unit.id}`} unit={unit} reference={invoice.reference} bank={bank} />
        ))}
      </div>
    </>
  );
}

InvoiceShow.layout = {
  breadcrumbs: [
    { title: "My orders", href: "/portal/services/orders" },
    { title: "Invoice", href: "#" },
  ],
};
