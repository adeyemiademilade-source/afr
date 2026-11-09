import { formatMoney } from '@/lib/currency';
import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import { route } from "ziggy-js";
import { CreditCard, Landmark, Loader2, Plus } from "lucide-react";
import { ViewLink } from "@/components/client/status-icon";

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold", onboarding: "blue", in_progress: "blue",
  paused: "gray", completed: "green", cancelled: "red",
};

export default function Index({ orders, packages, engagements }: { orders: any; packages: any[]; engagements: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const createForm = useForm({ package_id: "", engagement_id: "", scope: "" });

  const [payingId, setPayingId] = useState<number | null>(null);
  const payForm = useForm({ transaction_ref: "" });

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!createForm.data.package_id) return;
    createForm.post(route("portal.digital-marketing.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function submitPayment(orderId: number, e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    payForm.post(route("portal.payments.store", ["digital-marketing-order", orderId]), {
      preserveScroll: true,
      onSuccess: () => { payForm.reset(); setPayingId(null); },
    });
  }

  return (
    <>
      <Head title="Digital Marketing" />

      <div className="mb-3 md:mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Digital Marketing</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Marketing campaigns and orders you've placed, with their status and payment.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          New marketing order
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Advisor</th>
                <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {orders.data.map((o: any) => (
              <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3 font-medium">
                  <Link href={route("portal.digital-marketing.show", o.id)} className="hover:underline">{o.reference}</Link>
                </td>
                <td data-cell="meta" data-label="Package" className="px-4 py-3">{o.package?.name}</td>
                <td data-cell="meta" data-label="Cycle" className="px-4 py-3 text-[#0A1F1C]/50">{o.package?.billing_cycle}</td>
                <td data-cell="meta" data-label="Payment" className="px-4 py-3">
                  {o.paid ? (
                    <span className="text-[12px] font-semibold text-[#373461]">Paid</span>
                  ) : payingId === o.id ? (
                    <div className="w-44 max-w-full space-y-1.5 md:w-auto">
                      <form method="POST" action={route("portal.payments.paystack.initialize", ["digital-marketing-order", o.id])}>
                        <input type="hidden" name="_token" value={(document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content} />
                        <button type="submit" className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#373461] px-2 py-1 text-[12px] font-semibold text-white">
                          <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Pay with card
                        </button>
                      </form>
                      <form onSubmit={(e) => submitPayment(o.id, e)} className="flex gap-1">
                        <input
                          placeholder="Bank transfer ref"
                          value={payForm.data.transaction_ref}
                          onChange={(e) => payForm.setData("transaction_ref", e.target.value)}
                          className="w-full rounded-lg border border-[#0A1F1C]/15 px-1.5 py-1 text-[12px]"
                        />
                        <button
                          disabled={payForm.processing}
                          aria-label="Submit bank transfer reference"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0A1F1C]/8 px-2 py-1 text-[12px] font-semibold disabled:opacity-50"
                        >
                          <Landmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Go
                        </button>
                      </form>
                    </div>
                  ) : (
                    <button
                      onClick={() => setPayingId(o.id)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#B3401F] hover:underline"
                    >
                      <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {formatMoney(o.amount)} due
                    </button>
                  )}
                </td>
                <td data-cell="status" className="px-4 py-3 capitalize">{o.status.replace(/_/g, " ")}</td>
                <td data-cell="meta" data-label="Advisor" className="px-4 py-3">{o.advisor?.user?.name || "Not yet assigned"}</td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <div className="hidden md:block">
                    <ViewLink href={route("portal.digital-marketing.show", o.id)} label={`View ${o.reference}`} />
                  </div>
                  <RowMenu
                    label={`Actions for ${o.reference}`}
                    actions={[{ label: "View", href: route("portal.digital-marketing.show", o.id) }]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={orders} />

      {showCreate && (
        <Modal title="New digital marketing order" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
              <option value="">Select package…</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {formatMoney(p.price)} / {p.billing_cycle}</option>
              ))}
            </select>
            <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
              <option value="">No engagement (standalone)</option>
              {engagements.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
            </select>
            <textarea placeholder="Scope (e.g. 12 posts/month, 2 ad campaigns)" value={createForm.data.scope} onChange={(e) => createForm.setData("scope", e.target.value)} className="input" rows={3} />
            <button disabled={createForm.processing} className="btn-primary flex items-center justify-center gap-2">
              {createForm.processing ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {createForm.processing ? "Creating…" : "Create order"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "My orders", href: "/portal/services/orders" },
  ],
};
