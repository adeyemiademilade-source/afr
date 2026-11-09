import { formatMoney } from '@/lib/currency';
import { Head, Link, useForm } from "@inertiajs/react";
import { Loader2, Plus, Send } from "lucide-react";
import { ViewLink } from "@/components/client/status-icon";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";

// Assumption: no client-portal layout was in the files you shared, so
// this doesn't wrap itself in one — add `ClientLayout` (or whatever
// it's actually called) the same way AdminLayout is used elsewhere.

// FIXED — Engagement.status is now a rollup derived from serviceOrders
// (see Engagement::status()) and can only ever be one of these 4 coarse
// values. The old rich CAC-specific stages (documents_requested,
// cac_submitted, etc.) moved to each ServiceOrder.details.sub_status —
// no longer a possible value of e.status at all.
const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

export default function Index({ engagements, packages }: { engagements: any; packages: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const createForm = useForm({ package_id: "", notes: "" });

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!createForm.data.package_id) return;
    createForm.post(route("portal.business-registration.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  return (
    <>
      <Head title="Business Registration" />

      <div className="mb-3 md:mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Business Registration</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Your CAC business registration engagements, from payment through approval.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          New order
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Package</th>
              <th className="px-4 py-3">Documents</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {engagements.data.map((e: any) => (
              <tr key={e.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3 font-medium">
                  <Link href={route("portal.business-registration.show", e.id)} className="hover:underline">{e.reference}</Link>
                </td>
                <td data-cell="meta" data-label="Package" className="px-4 py-3">{e.package?.name}</td>
                <td data-cell="meta" data-label="Documents" className="px-4 py-3">{e.documents_uploaded} / {e.documents_required}</td>
                <td data-cell="meta" data-label="Payment" className="px-4 py-3">
                  {e.paid ? (
                    <span className="text-[12px] font-semibold text-[#373461]">Paid</span>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#B3401F]">{formatMoney(e.amount)} due</span>
                  )}
                </td>
                <td data-cell="status" className="px-4 py-3 capitalize">{e.status.replace(/_/g, " ")}</td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <div className="hidden md:block">
                    <ViewLink href={route("portal.business-registration.show", e.id)} label={`View ${e.reference}`} />
                  </div>
                  <RowMenu
                    label={`Actions for ${e.reference}`}
                    actions={[{ label: "View", href: route("portal.business-registration.show", e.id) }]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={engagements} />

      {showCreate && (
        <Modal title="New business registration order" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
              <option value="">Select a package…</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {formatMoney(p.price)}</option>
              ))}
            </select>
            <textarea placeholder="Anything we should know before we start?" value={createForm.data.notes} onChange={(e) => createForm.setData("notes", e.target.value)} className="input" rows={3} />
            <button disabled={createForm.processing} className="btn-primary flex items-center justify-center gap-2">
              {createForm.processing ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {createForm.processing ? "Submitting…" : "Submit order"}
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
