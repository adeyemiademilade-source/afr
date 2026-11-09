import { formatMoney } from '@/lib/currency';
import { Head, Link, router, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import { ArrowLeft, CreditCard, Download, Landmark, Loader2, Receipt, RefreshCw, Save } from "lucide-react";

const STATUS_TONE = { pending_payment: "gray", active: "green", expiring_soon: "gold", expired: "red", cancelled: "red" };

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className="mt-0.5 text-[13px] text-[#0A1F1C] md:mt-1 md:text-[14px]">{children ?? "—"}</div>
    </div>
  );
}

export default function Show({ order }: { order: any }) {
  const payForm = useForm({ transaction_ref: "" });

  function requestRenewal() {
    router.patch(route("portal.virtual-address.request-renewal", order.id), {}, { preserveScroll: true });
  }

  function submitPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    payForm.post(route("portal.payments.store", ["virtual-address-order", order.id]), {
      preserveScroll: true,
      onSuccess: () => payForm.reset(),
    });
  }

  const pendingPayment = order.payments?.find((p: any) => p.status === "pending");
  const successfulPayment = order.payments?.find((p: any) => p.status === "success");

  return (
    <>
      <Head title={`Virtual Address — ${order.reference}`} />

      <div className="mb-4 flex items-center justify-between">
        <Link href={route("portal.virtual-address.index")} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          Back to my virtual address orders
        </Link>
        {(order.status === "expiring_soon" || order.status === "expired") && (
          <button
            onClick={requestRenewal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAE9F4] px-3 py-1.5 text-[12.5px] md:px-4 md:py-2 md:text-[13px] font-semibold text-[#373461]"
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            Request renewal
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2 md:mb-6">
          <div>
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{order.reference}</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Requested {formatDate(order.created_at)}</p>
          </div>
          <StatusBadge label={order.status} tone={STATUS_TONE[order.status]} />
        </div>

        {order.status === "pending_payment" && !order.paid && (
          <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
            <div className="mb-3 text-[13px] font-semibold text-[#0A1F1C]/70">
              This order is awaiting payment. A location will be assigned once it's confirmed.
            </div>

            {pendingPayment ? (
              <div>
                <p className="text-[13.5px] font-semibold text-[#8A6D1D]">Awaiting confirmation</p>
                <p className="mt-1 text-[12px] text-[#0A1F1C]/50">
                  Ref submitted: {pendingPayment.meta?.submitted_transaction_ref}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[13.5px] font-semibold text-[#B3401F]">
                  {formatMoney(order.amount)} due
                </p>

                <form method="POST" action={route("portal.payments.paystack.initialize", ["virtual-address-order", order.id])}>
                  <input type="hidden" name="_token" value={(document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content} />
                  <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#373461] py-2 text-[13.5px] font-semibold text-white">
                    <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Pay with card
                  </button>
                </form>

                <div className="text-center text-[11px] uppercase tracking-wide text-[#0A1F1C]/30">or</div>

                <form onSubmit={submitPayment} className="space-y-2">
                  <p className="text-[12px] text-[#0A1F1C]/50">
                    Transfer to [bank details] then enter your transaction reference below.
                  </p>
                  <input
                    placeholder="Transaction reference"
                    value={payForm.data.transaction_ref}
                    onChange={(e) => payForm.setData("transaction_ref", e.target.value)}
                    className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-blue-500"
                  />
                  {payForm.errors.transaction_ref && (
                    <p className="text-[12px] text-[#B3401F]">{payForm.errors.transaction_ref}</p>
                  )}
                  <button disabled={payForm.processing} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F1C]/8 py-2 text-[13.5px] font-semibold text-[#0A1F1C] disabled:opacity-50">
                    {payForm.processing ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                    ) : (
                      <Landmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    {payForm.processing ? "Submitting…" : "I've made the transfer"}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Engagement">{order.engagement?.reference ?? "Standalone"}</Field>
          <Field label="Plan">
            <span className="capitalize">{order.plan}</span>
          </Field>
          <Field label="Amount">{formatMoney(order.amount)}</Field>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Location">
            {order.location ? (
              <>
                {order.location.name}
                <div className="text-[12px] text-[#0A1F1C]/50">
                  {order.location.address_line}, {order.location.city}, {order.location.state}
                </div>
              </>
            ) : "Not yet assigned"}
          </Field>
          <Field label="Start date">{formatDate(order.start_date)}</Field>
          <Field label="End date">{formatDate(order.end_date)}</Field>
          <Field label="Paid">
            {order.paid ? (
              <div className="flex items-center gap-2">
                <span>Yes</span>
                {successfulPayment && (
                  <>
                    <a
                      href={route("portal.payments.invoice.preview", successfulPayment.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[12px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C] hover:underline"
                      title="View invoice"
                    >
                      <Save className="mr-1 inline h-3 w-3" /> 
                    </a>
                    
                  </>
                )}
              </div>
            ) : "No"}
          </Field>
          <Field label="Auto-renew">{order.auto_renew ? "Yes" : "No"}</Field>
          <Field label="Mail forwarding">{order.mail_forwarding_enabled ? "Enabled" : "Disabled"}</Field>
        </div>
      </div>
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "My orders", href: "/portal/services/orders" },
    { title: "Order details", href: "#" },
  ],
};
