import { formatMoney } from '@/lib/currency';
import { Head, Link, useForm } from "@inertiajs/react";
import { Loader2, Plus } from "lucide-react";
import { ViewLink } from "@/components/client/status-icon";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold", in_progress: "blue", in_review: "blue",
  revision_requested: "gold", approved: "blue", delivered: "green", cancelled: "red",
};

export default function Index({ orders, packages, engagements }: { orders: any; packages: any[]; engagements: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const createForm = useForm({ package_id: "", engagement_id: "", brief: "", due_date: "" });

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!createForm.data.package_id) return;
    createForm.post(route("portal.branding-orders.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  return (
    <>
      <Head title="Branding Orders" />

      <div className="mb-3 md:mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Branding Orders</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Logo, brand kit, and design orders you've placed, with their status and payment.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          New branding order
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Package</th>
              <th className="px-4 py-3">Revisions</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {orders.data.map((o: any) => (
              <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3 font-medium">
                  <Link href={route("portal.branding-orders.show", o.id)} className="hover:underline">{o.reference}</Link>
                </td>
                <td data-cell="meta" data-label="Package" className="px-4 py-3">{o.package?.name}</td>
                <td data-cell="meta" data-label="Revisions" className="px-4 py-3">{o.revisions_used} / {o.revisions_included}</td>
                <td data-cell="meta" data-label="Due" className="px-4 py-3">{o.due_date || "—"}</td>
                <td data-cell="meta" data-label="Payment" className="px-4 py-3">
                  {o.paid ? (
                    <span className="text-[12px] font-semibold text-[#373461]">Paid</span>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#B3401F]">{formatMoney(o.amount)} due</span>
                  )}
                </td>
                <td data-cell="status" className="px-4 py-3 capitalize">{o.status.replace(/_/g, " ")}</td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <div className="hidden md:block">
                    <ViewLink href={route("portal.branding-orders.show", o.id)} label={`View ${o.reference}`} />
                  </div>
                  <RowMenu
                    label={`Actions for ${o.reference}`}
                    actions={[{ label: "View", href: route("portal.branding-orders.show", o.id) }]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={orders} />

      {showCreate && (
        <Modal title="New branding order" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
              <option value="">Select package…</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {formatMoney(p.price)}</option>
              ))}
            </select>
            <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
              <option value="">No engagement (standalone)</option>
              {engagements.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
            </select>
            <textarea placeholder="Design brief" value={createForm.data.brief} onChange={(e) => createForm.setData("brief", e.target.value)} className="input" rows={3} />
            <input type="date" value={createForm.data.due_date} onChange={(e) => createForm.setData("due_date", e.target.value)} className="input" />
            {createForm.errors.due_date && <p className="text-[12px] text-[#B3401F]">{createForm.errors.due_date}</p>}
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
