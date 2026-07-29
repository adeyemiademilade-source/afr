import { Head, useForm } from "@inertiajs/react";
import { Download, Receipt, Save } from "lucide-react";
import { route } from "ziggy-js";

export default function Show({ engagement }: { engagement: any }) {
  const payForm = useForm({ transaction_ref: "" });

  function submitPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    payForm.post(route("portal.payments.store", ["engagement", engagement.id]), {
      preserveScroll: true,
      onSuccess: () => payForm.reset(),
    });
  }

  const pendingPayment = engagement.payments?.find((p: any) => p.status === "pending");
  const successfulPayment = engagement.payments?.find((p: any) => p.status === "success");

  return (
    <>
      <Head title={engagement.reference} />

      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-[16px] font-semibold">{engagement.reference}</h1>
        <span className="rounded-lg bg-[#0A1F1C]/[0.04] px-3 py-1 text-[12.5px] font-semibold capitalize">
          {engagement.status.replace(/_/g, " ")}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
          <h2 className="mb-2 text-[13px] font-semibold text-[#0A1F1C]/50">Package</h2>
          <p className="text-[14px] font-medium">{engagement.package?.name}</p>
          <p className="text-[12.5px] text-[#0A1F1C]/50">₦{Number(engagement.amount).toLocaleString()}</p>
        </div>

        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
          <h2 className="mb-2 text-[13px] font-semibold text-[#0A1F1C]/50">Payment</h2>

          {engagement.paid ? (
            <div className="flex items-center gap-2">
              <p className="text-[14px] font-semibold text-[#0B6E4F]">Paid</p>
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
          ) : pendingPayment ? (
            <div>
              <p className="text-[13.5px] font-semibold text-[#8A6D1D]">Awaiting confirmation</p>
              <p className="mt-1 text-[12px] text-[#0A1F1C]/50">
                Ref submitted: {pendingPayment.meta?.submitted_transaction_ref}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[13.5px] font-semibold text-[#B3401F]">
                ₦{Number(engagement.amount).toLocaleString()} due
              </p>

              <form method="POST" action={route("portal.payments.paystack.initialize", ["engagement", engagement.id])}>
                <input type="hidden" name="_token" value={(document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content} />
                <button type="submit" className="btn-primary w-full">Pay with card</button>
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
                  className="input"
                />
                {payForm.errors.transaction_ref && (
                  <p className="text-[12px] text-[#B3401F]">{payForm.errors.transaction_ref}</p>
                )}
                <button disabled={payForm.processing} className="btn-primary w-full">
                  {payForm.processing ? "Submitting…" : "I've made the transfer"}
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
          <h2 className="mb-2 text-[13px] font-semibold text-[#0A1F1C]/50">Documents</h2>
          <p className="text-[14px]">{engagement.documents_uploaded} / {engagement.documents_required} uploaded</p>
        </div>

        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
          <h2 className="mb-2 text-[13px] font-semibold text-[#0A1F1C]/50">Advisor</h2>
          <p className="text-[14px]">{engagement.advisor?.user?.name || "Not yet assigned"}</p>
        </div>
      </div>
    </>
  );
}