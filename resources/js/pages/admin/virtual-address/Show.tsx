import { Head, Link, router } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";

const STATUS_TONE = { pending_payment: "gray", active: "green", expiring_soon: "gold", expired: "red", cancelled: "red" };

// Laravel serializes timestamp/date fields as full ISO strings
// (e.g. "2026-08-06T00:00:00.000000Z") — trim to dd/mm/yy for display.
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
      <div className="mt-1 text-[14px] text-[#0A1F1C]">{children ?? "—"}</div>
    </div>
  );
}

export default function Show({ order }: { order: any }) {
  function renew() {
    router.patch(route("admin.virtual-address.renew", order.id), {}, { preserveScroll: true });
  }

  function destroyOrder() {
    if (!confirm(`Delete ${order.reference}? This can't be undone.`)) return;
    router.delete(route("admin.virtual-address.destroy", order.id));
  }

  return (
    <>
      <Head title={`Virtual Address Order — ${order.reference}`} />

      <div className="mb-4 flex items-center justify-between">
        <Link href={route("admin.virtual-address.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to virtual address orders
        </Link>
        <div className="flex gap-2">
          {(order.status === "expiring_soon" || order.status === "expired") && (
            <button onClick={renew} className="rounded-xl bg-[#EAF4EF] px-4 py-2 text-[13px] font-semibold text-[#0B6E4F]">
              Renew
            </button>
          )}
          <button onClick={destroyOrder} className="rounded-xl border border-[#B3261E]/20 px-4 py-2 text-[13px] font-semibold text-[#B3261E]">
            Delete
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <div className="text-[20px] font-semibold text-[#0A1F1C]">{order.reference}</div>
            <div className="text-[13px] text-[#0A1F1C]/50">
              Created {formatDate(order.created_at)}
            </div>
          </div>
          <StatusBadge label={order.status} tone={STATUS_TONE[order.status]} />
        </div>

        <div className="mb-6 grid grid-cols-2 gap-6 border-t border-[#0A1F1C]/8 pt-6 sm:grid-cols-3">
          <Field label="Client">{order.client?.name}</Field>
          <Field label="Engagement">{order.engagement?.reference ?? "Standalone"}</Field>
          <Field label="Advisor">{order.advisor?.title ?? "Unassigned"}</Field>
          <Field label="Plan">
            <span className="capitalize">{order.plan}</span>
          </Field>
          <Field label="Package">{order.package?.name}</Field>
          <Field label="Amount">₦{Number(order.amount).toLocaleString()}</Field>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-6 border-t border-[#0A1F1C]/8 pt-6 sm:grid-cols-3">
          <Field label="Location">
            {order.location ? (
              <>
                {order.location.name}
                <div className="text-[12px] text-[#0A1F1C]/50">
                  {order.location.address_line}, {order.location.city}, {order.location.state}
                </div>
              </>
            ) : "Unassigned"}
          </Field>
          <Field label="Start date">{formatDate(order.start_date)}</Field>
          <Field label="End date">{formatDate(order.end_date)}</Field>
          <Field label="Paid">{order.paid ? "Yes" : "No"}</Field>
          <Field label="Auto-renew">{order.auto_renew ? "Yes" : "No"}</Field>
          <Field label="Mail forwarding">{order.mail_forwarding_enabled ? "Enabled" : "Disabled"}</Field>
        </div>

        {order.notes && (
          <div className="border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Notes</div>
            <p className="mt-1 text-[14px] text-[#0A1F1C]/80">{order.notes}</p>
          </div>
        )}
      </div>
    </>
  );
}
