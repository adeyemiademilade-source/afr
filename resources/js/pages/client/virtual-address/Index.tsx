import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";

const STATUS_TONE: Record<string, string> = { pending_payment: "gray", active: "green", expiring_soon: "gold", expired: "red", cancelled: "red" };
const STATUS_OPTIONS = Object.keys(STATUS_TONE);

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function StatCard({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const toneClass = tone === "green" ? "text-[#0B6E4F]" : tone === "gold" ? "text-[#946200]" : "text-[#0A1F1C]";
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className={`mt-1 text-[22px] font-semibold ${toneClass}`}>{value}</div>
    </div>
  );
}

export default function Index({ orders, stats, filters, engagements, packages }: { orders: any; stats: any; filters: any; engagements: any[]; packages: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const createForm = useForm({ engagement_id: "", package_id: "", mail_forwarding_enabled: false, auto_renew: false });

  function applyFilter(status: string) {
    router.get(route("portal.virtual-address.index"), { status }, { preserveState: true });
  }

  function requestRenewal(order: any) {
    router.patch(route("portal.virtual-address.request-renewal", order.id), {}, { preserveScroll: true });
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!createForm.data.package_id) return;
    createForm.post(route("portal.virtual-address.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  return (
    <>
      <Head title="Virtual Address" />

      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total orders" value={String(stats.total)} />
        <StatCard label="Active" value={String(stats.active)} tone="green" />
        <StatCard label="Expiring soon" value={String(stats.expiring_soon)} tone="gold" />
        <StatCard label="Next renewal" value={formatDate(stats.next_end_date)} />
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px]">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
          New virtual address order
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">End date</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {orders.data.map((o: any) => (
              <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3 font-medium">{o.reference}</td>
                <td className="px-4 py-3">{o.location ? `${o.location.name}, ${o.location.city}` : "Not yet assigned"}</td>
                <td className="px-4 py-3 capitalize">{o.plan}</td>
                <td className="px-4 py-3">{formatDate(o.end_date)}</td>
                <td className="px-4 py-3">
                  {o.paid ? (
                    <span className="text-[12px] font-semibold text-[#0B6E4F]">Paid</span>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#B3401F]">₦{Number(o.amount).toLocaleString()} due</span>
                  )}
                </td>
                <td className="px-4 py-3"><StatusBadge label={o.status} tone={STATUS_TONE[o.status]} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    {(o.status === "expiring_soon" || o.status === "expired") && (
                      <button onClick={() => requestRenewal(o)} className="rounded-lg bg-[#EAF4EF] px-2.5 py-1 text-[12px] font-semibold text-[#0B6E4F]">Renew</button>
                    )}
                    <Link href={route("portal.virtual-address.show", o.id)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">View</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination paginator={orders} />

      {showCreate && (
        <Modal title="New virtual address order" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
              <option value="">Select package…</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — ₦{Number(p.price).toLocaleString()} / {p.billing_cycle}</option>
              ))}
            </select>
            {createForm.errors.package_id && <p className="text-[12px] text-[#B3401F]">{createForm.errors.package_id}</p>}

            <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
              <option value="">No engagement (standalone)</option>
              {engagements.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
            </select>

            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={createForm.data.mail_forwarding_enabled} onChange={(e) => createForm.setData("mail_forwarding_enabled", e.target.checked)} />
              Mail forwarding enabled
            </label>
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={createForm.data.auto_renew} onChange={(e) => createForm.setData("auto_renew", e.target.checked)} />
              Auto-renew
            </label>

            <button disabled={createForm.processing} className="btn-primary">
              {createForm.processing ? "Creating…" : "Create order"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}