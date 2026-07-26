import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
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

      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[16px] font-semibold">Your branding orders</h1>
        <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
          New branding order
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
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
                <td className="px-4 py-3 font-medium">{o.reference}</td>
                <td className="px-4 py-3">{o.package?.name}</td>
                <td className="px-4 py-3">{o.revisions_used} / {o.revisions_included}</td>
                <td className="px-4 py-3">{o.due_date || "—"}</td>
                <td className="px-4 py-3">
                  {o.paid ? (
                    <span className="text-[12px] font-semibold text-[#0B6E4F]">Paid</span>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#B3401F]">₦{Number(o.amount).toLocaleString()} due</span>
                  )}
                </td>
                <td className="px-4 py-3 capitalize">{o.status.replace(/_/g, " ")}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={route("portal.branding-orders.show", o.id)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination paginator={orders} />

      {showCreate && (
        <Modal title="New branding order" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
              <option value="">Select package…</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — ₦{Number(p.price).toLocaleString()}</option>
              ))}
            </select>
            <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
              <option value="">No engagement (standalone)</option>
              {engagements.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
            </select>
            <textarea placeholder="Design brief" value={createForm.data.brief} onChange={(e) => createForm.setData("brief", e.target.value)} className="input" rows={3} />
            <input type="date" value={createForm.data.due_date} onChange={(e) => createForm.setData("due_date", e.target.value)} className="input" />
            {createForm.errors.due_date && <p className="text-[12px] text-[#B3401F]">{createForm.errors.due_date}</p>}
            <button disabled={createForm.processing} className="btn-primary">
              {createForm.processing ? "Creating…" : "Create order"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}