import { formatMoney } from '@/lib/currency';
import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import { route } from "ziggy-js";
import { IconLabel, ViewLink } from "@/components/client/status-icon";
import { humanize, type Tone } from "@/lib/order-status";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Plus, RefreshCw, XCircle, type LucideIcon } from "lucide-react";

// Virtual-address statuses aren't the order statuses the shared StatusIcon
// knows (active / expiring soon / expired), so this page maps its own: the
// icon and colour for each, drawn with the shared IconLabel.
const STATUS: Record<string, { icon: LucideIcon; tone: Tone }> = {
  pending_payment: { icon: Clock, tone: "gray" },
  active: { icon: CheckCircle2, tone: "green" },
  expiring_soon: { icon: AlertTriangle, tone: "gold" },
  expired: { icon: XCircle, tone: "red" },
  cancelled: { icon: XCircle, tone: "red" },
};
const STATUS_OPTIONS = Object.keys(STATUS);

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
  const toneClass = tone === "green" ? "text-[#373461]" : tone === "gold" ? "text-[#946200]" : "text-[#0A1F1C]";
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/15 bg-white shadow-sm shadow-[#373461]/10 px-3 py-2.5 md:p-4">
      <div className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/65 md:text-[12px]">{label}</div>
      <div className={`mt-0.5 text-lg font-bold md:mt-1 md:text-[22px] ${toneClass}`}>{value}</div>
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

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-bold text-[#0A1F1C] md:text-xl">Virtual Address</h1>
        <p className="mt-0.5 text-[14px] text-[#0A1F1C]/75">Your registered virtual address orders, renewals, and mail forwarding.</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:gap-4 md:grid-cols-4">
        <StatCard label="Total orders" value={String(stats.total)} />
        <StatCard label="Active" value={String(stats.active)} tone="green" />
        <StatCard label="Expiring soon" value={String(stats.expiring_soon)} tone="gold" />
        <StatCard label="Next renewal" value={formatDate(stats.next_end_date)} />
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="rounded-xl border border-[#0A1F1C]/20 bg-white px-3 py-2 text-[14.5px]">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-4 py-2 text-[14.5px] font-semibold text-white"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          New virtual address order
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/15 bg-white shadow-sm shadow-[#373461]/10">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/15 bg-[#0A1F1C]/[0.02] text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">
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
              <tr key={o.id} className="border-b border-[#0A1F1C]/15 last:border-0">
                <td data-cell="title" className="px-4 py-3 font-medium">
                  <Link href={route("portal.virtual-address.show", o.id)} className="hover:underline">{o.reference}</Link>
                </td>
                <td data-cell="meta" data-label="Location" className="px-4 py-3">{o.location ? `${o.location.name}, ${o.location.city}` : "Not yet assigned"}</td>
                <td data-cell="meta" data-label="Plan" className="px-4 py-3 capitalize">{o.plan}</td>
                <td data-cell="meta" data-label="End date" className="px-4 py-3">{formatDate(o.end_date)}</td>
                <td data-cell="meta" data-label="Payment" className="px-4 py-3">
                  {o.paid ? (
                    <span className="text-[13px] font-semibold text-[#373461]">Paid</span>
                  ) : (
                    <span className="text-[13px] font-semibold text-[#B3401F]">{formatMoney(o.amount)} due</span>
                  )}
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <IconLabel icon={(STATUS[o.status] ?? STATUS.pending_payment).icon} label={humanize(o.status)} tone={STATUS[o.status]?.tone ?? "gray"} />
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <div className="hidden justify-end gap-2 md:flex">
                    {(o.status === "expiring_soon" || o.status === "expired") && (
                      <button
                        onClick={() => requestRenewal(o)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#EAE9F4] px-2.5 py-1 text-[13px] font-semibold text-[#373461]"
                      >
                        <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Renew
                      </button>
                    )}
                    <ViewLink href={route("portal.virtual-address.show", o.id)} label={`View ${o.reference}`} />
                  </div>
                  {/* Phones: View and Renew both live in the "⋯" menu. */}
                  <RowMenu
                    label={`Actions for ${o.reference}`}
                    actions={[
                      { label: "View", href: route("portal.virtual-address.show", o.id) },
                      {
                        label: "Renew",
                        onClick: () => requestRenewal(o),
                        hidden: !(o.status === "expiring_soon" || o.status === "expired"),
                      },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={orders} />

      {showCreate && (
        <Modal title="New virtual address order" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
              <option value="">Select package…</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {formatMoney(p.price)} / {p.billing_cycle}</option>
              ))}
            </select>
            {createForm.errors.package_id && <p className="text-[13px] text-[#B3401F]">{createForm.errors.package_id}</p>}

            <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
              <option value="">No engagement (standalone)</option>
              {engagements.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
            </select>

            <label className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={createForm.data.mail_forwarding_enabled} onChange={(e) => createForm.setData("mail_forwarding_enabled", e.target.checked)} />
              Mail forwarding enabled
            </label>
            <label className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={createForm.data.auto_renew} onChange={(e) => createForm.setData("auto_renew", e.target.checked)} />
              Auto-renew
            </label>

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
