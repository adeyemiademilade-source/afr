import { formatBase } from "@/lib/currency";
import { router, useForm, usePage } from "@inertiajs/react";
import { useState } from "react";
import { route } from "ziggy-js";
import { IconLabel, TONE_ICON } from "@/components/client/status-icon";
import { Clock, CreditCard, Download, Landmark, Loader2 } from "lucide-react";
import { formatDate, humanize } from "@/lib/order-status";

// Mirrors App\Support\OrderPaymentState — the server decides what can be
// done about payment; this only draws it.
export type PayableType = "service-order" | "engagement";

// What will actually be asked (App\Support\PaymentCharges): the order's price,
// plus VAT, plus — on card only, when the business passes it on — the gateway fee.
export type ChargeBreakdown = { subtotal: number; vat_rate: number; vat: number; fee: number; total: number; fee_passed: boolean };

export type PaymentInfo = {
  state: "paid" | "refunded" | "cancelled" | "awaiting_quote" | "awaiting_confirmation" | "processing" | "payable";
  can_pay: boolean;
  amount: number | string | null;
  charges?: { card: ChargeBreakdown; transfer: ChargeBreakdown } | null;
  last_failed: boolean;
  bank: { name: string; account_name: string; account_number: string } | null;
};

export type PaymentRecord = {
  id: number;
  reference: string;
  provider: string;
  status: string;
  amount: number | string;
  submitted_ref: string | null;
  has_proof?: boolean;
  created_at: string;
  paid_at: string | null;
};

const PAYMENT_STATUS: Record<string, { label: string; tone: "green" | "gold" | "red" | "gray" }> = {
  success: { label: "Successful", tone: "green" },
  pending: { label: "Pending", tone: "gold" },
  failed: { label: "Failed", tone: "red" },
  refunded: { label: "Refunded", tone: "gray" },
};

function providerLabel(provider: string): string {
  if (provider === "paystack") return "Card";
  if (provider === "bank_transfer") return "Bank transfer";
  return humanize(provider);
}

/**
 * Starts a card payment for an unpaid order. The server answers with an
 * Inertia location redirect to Paystack's hosted checkout (see
 * InitializesPaystackPayment), or bounces back with errors.payment — which
 * the page shows — if the order can't be paid.
 */
export function PayNowButton({
  payableType,
  payableId,
  label = "Pay now",
  className = "",
}: {
  payableType: PayableType;
  payableId: number;
  label?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        router.post(
          route("portal.payments.paystack.initialize", [payableType, payableId]),
          {},
          {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
          },
        )
      }
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#373461] font-semibold text-white disabled:opacity-60 ${className}`}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{busy ? "Redirecting…" : label}</span>
    </button>
  );
}

export default function OrderPaymentCard({
  payableType,
  payableId,
  payment,
  payments,
}: {
  payableType: PayableType;
  payableId: number;
  payment: PaymentInfo;
  payments: PaymentRecord[];
}) {
  const { errors } = usePage().props as { errors?: Record<string, string> };
  const transfer = useForm<{ transaction_ref: string; proof: File | null }>({ transaction_ref: "", proof: null });
  // Bumped after a successful submit so the (uncontrolled) file input clears too.
  const [fileKey, setFileKey] = useState(0);

  const pendingTransfer = payments.find((p) => p.status === "pending" && p.provider !== "paystack");
  // What is actually charged — always naira, whatever currency prices are shown in.
  // With VAT / a passed-on gateway fee the card total and the transfer total
  // differ (a transfer has no gateway fee), so each is shown where it applies.
  const amountLabel = formatBase(payment.charges?.card.total ?? payment.amount);
  const transferLabel = formatBase(payment.charges?.transfer.total ?? payment.amount);
  const { chargePolicy } = usePage().props as { chargePolicy?: { vat_label?: string } };
  const vatLabel = chargePolicy?.vat_label || "VAT";

  function submitTransfer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    transfer.post(route("portal.payments.store", [payableType, payableId]), {
      preserveScroll: true,
      forceFormData: true,
      onSuccess: () => {
        transfer.reset();
        setFileKey((k) => k + 1);
      },
    });
  }

  const badge = {
    paid: <IconLabel icon={TONE_ICON.green} label="Paid" tone="green" />,
    refunded: <IconLabel icon={TONE_ICON.gray} label="Refunded" tone="gray" />,
    cancelled: <IconLabel icon={TONE_ICON.red} label="Cancelled" tone="gray" />,
    awaiting_quote: <IconLabel icon={Clock} label="Awaiting quote" tone="gold" />,
    awaiting_confirmation: <IconLabel icon={Clock} label="Awaiting confirmation" tone="gold" />,
    processing: <IconLabel icon={CreditCard} label={`${amountLabel} due`} tone="red" />,
    payable: <IconLabel icon={CreditCard} label={`${amountLabel} due`} tone="red" />,
  }[payment.state];

  return (
    <section className="rounded-2xl border border-[#0A1F1C]/15 bg-white shadow-sm shadow-[#373461]/10 p-4 md:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <h2 className="text-[14px] font-semibold text-[#0A1F1C]">Payment</h2>
        {badge}
      </div>

      {errors?.payment && (
        <p className="mb-3 rounded-lg bg-[#FBEEE9] px-3 py-2 text-[13.5px] text-[#B3401F]">{errors.payment}</p>
      )}

      {payment.state === "awaiting_quote" && (
        <p className="text-[13.5px] text-[#0A1F1C]/75">
          This is priced after assessment. Our team is reviewing your request and will confirm the exact price here
          shortly — you'll be able to pay once it's set.
        </p>
      )}

      {payment.state === "refunded" && (
        <p className="text-[13.5px] text-[#0A1F1C]/75">
          Your payment for this order was refunded, so there's nothing to pay. Message your advisor if you have any questions.
        </p>
      )}
      {payment.state === "cancelled" && (
        <p className="text-[13.5px] text-[#0A1F1C]/75">This order was cancelled, so there's nothing to pay.</p>
      )}

      {payment.state === "paid" && (
        <p className="text-[13.5px] text-[#0A1F1C]/75">Payment received — thank you. Work is under way.</p>
      )}

      {payment.state === "awaiting_confirmation" && (
        <div>
          <p className="text-[14.5px] font-semibold text-[#8A6D1D]">We're confirming your transfer</p>
          <p className="mt-1 text-[13.5px] text-[#0A1F1C]/75">
            Work begins once it's confirmed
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

      {payment.can_pay && (
        <div className="space-y-3">
          <p className="text-[13.5px] text-[#0A1F1C]/75">
            This order is awaiting payment. Work begins once it's confirmed.
          </p>

          {payment.state === "processing" && (
            <p className="text-[13.5px] text-[#8A6D1D]">
              You started a card payment that wasn't completed. You can start it again below.
            </p>
          )}
          {payment.last_failed && (
            <p className="text-[13.5px] text-[#B3401F]">Your last payment attempt didn't go through. You can try again.</p>
          )}

          {payment.charges && (payment.charges.card.vat > 0 || payment.charges.card.fee > 0) && (
            <dl className="space-y-1 rounded-lg bg-[#0A1F1C]/[0.03] px-3 py-2 text-[13px] text-[#0A1F1C]/80">
              <div className="flex justify-between"><dt>Order</dt><dd>{formatBase(payment.charges.card.subtotal)}</dd></div>
              {payment.charges.card.vat > 0 && (
                <div className="flex justify-between"><dt>{vatLabel} ({payment.charges.card.vat_rate}%)</dt><dd>{formatBase(payment.charges.card.vat)}</dd></div>
              )}
              {payment.charges.card.fee > 0 && (
                <div className="flex justify-between"><dt>Card processing fee</dt><dd>{formatBase(payment.charges.card.fee)}</dd></div>
              )}
              <div className="flex justify-between border-t border-[#0A1F1C]/10 pt-1 font-semibold"><dt>Total by card</dt><dd>{amountLabel}</dd></div>
              {payment.charges.card.fee > 0 && payment.charges.transfer.total < payment.charges.card.total && (
                <div className="pt-1 text-[12px] text-[#0A1F1C]/55">Paying by bank transfer is {transferLabel} — no processing fee.</div>
              )}
            </dl>
          )}

          <PayNowButton
            payableType={payableType}
            payableId={payableId}
            label={payment.state === "processing" || payment.last_failed ? `Retry card payment · ${amountLabel}` : `Pay ${amountLabel} with card`}
            className="w-full py-2.5 text-[14.5px]"
          />

          {/* Only offered when company bank details are configured, and
              not while a card payment is in progress (the server refuses
              a second, parallel payment). */}
          {payment.bank && payment.state === "payable" && (
            <>
              <div className="text-center text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">or pay by bank transfer</div>

              <form onSubmit={submitTransfer} className="space-y-2">
                <div className="rounded-lg bg-[#0A1F1C]/[0.03] px-3 py-2 text-[13.5px] text-[#0A1F1C]/85">
                  <div>
                    Transfer {transferLabel} to <span className="font-semibold">{payment.bank.name}</span>
                  </div>
                  <div>
                    {payment.bank.account_name} · <span className="font-semibold">{payment.bank.account_number}</span>
                  </div>
                </div>
                <input
                  placeholder="Transaction reference"
                  value={transfer.data.transaction_ref}
                  onChange={(e) => transfer.setData("transaction_ref", e.target.value)}
                  className="w-full rounded-lg border border-[#0A1F1C]/20 px-3 py-2 text-[14.5px] outline-none focus:border-blue-500"
                />
                {transfer.errors.transaction_ref && (
                  <p className="text-[13px] text-[#B3401F]">{transfer.errors.transaction_ref}</p>
                )}
                <label className="block text-[13px] font-semibold text-[#0A1F1C]/80">
                  Proof of payment <span className="text-[#B3401F]">*</span>
                  <input
                    key={fileKey}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={(e) => transfer.setData("proof", e.target.files?.[0] ?? null)}
                    className="mt-1 block w-full text-[13px] font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-[#0A1F1C]/8 file:px-3 file:py-1.5 file:text-[13px] file:font-semibold file:text-[#0A1F1C]"
                  />
                  <span className="mt-0.5 block text-[12px] font-normal text-[#0A1F1C]/60">
                    Your bank receipt or a screenshot of the transfer — PDF, JPG or PNG, up to 10 MB.
                  </span>
                </label>
                {transfer.errors.proof && <p className="text-[13px] text-[#B3401F]">{transfer.errors.proof}</p>}
                <button
                  disabled={transfer.processing || !transfer.data.transaction_ref || !transfer.data.proof}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F1C]/8 py-2 text-[14.5px] font-semibold text-[#0A1F1C] disabled:opacity-50"
                >
                  {transfer.processing ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <Landmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{transfer.processing ? "Submitting…" : "I've made the transfer"}</span>
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {payments.length > 0 && (
        <div className="mt-5 border-t border-[#0A1F1C]/15 pt-4">
          <div className="mb-2 text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">Payment history</div>
          <ul className="space-y-2">
            {payments.map((p) => {
              const status = PAYMENT_STATUS[p.status] ?? { label: humanize(p.status), tone: "gray" as const };
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px] md:text-[13.5px]">
                  <div className="text-[#0A1F1C]/85">
                    {formatDate(p.paid_at ?? p.created_at)} · {providerLabel(p.provider)} · {formatBase(p.amount)}
                  </div>
                  <div className="flex items-center gap-3">
                    {p.has_proof && (
                      <a
                        href={route("portal.payments.proof", p.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#0A1F1C]/75 hover:text-[#0A1F1C] hover:underline"
                      >
                        View proof
                      </a>
                    )}
                    {p.status === "success" && (
                      <a
                        href={route("portal.payments.invoice.download", p.id)}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0A1F1C]/75 hover:text-[#0A1F1C] hover:underline"
                      >
                        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Download invoice
                      </a>
                    )}
                    <IconLabel icon={TONE_ICON[status.tone]} label={status.label} tone={status.tone} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
