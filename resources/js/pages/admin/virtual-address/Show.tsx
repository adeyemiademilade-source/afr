import { Head, Link, router } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";

const STATUS_TONE: Record<string, string> = { pending_payment: "gray", active: "green", expiring_soon: "gold", expired: "red", cancelled: "red" };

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
      <div className="mt-0.5 text-[13px] text-[#0A1F1C] md:mt-1 md:text-[14px]">{children ?? "—"}</div>
    </div>
  );
}

export default function Show({ order }: { order: any }) {
  const details = order.details || {};
  // Richer sub-status drives the badge/renew condition now — the
  // top-level status column only ever holds pending_payment/in_progress/
  // completed/cancelled, which would show "in progress" for every
  // active/expiring/expired order otherwise.
  const displayStatus = details.sub_status ?? order.status;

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

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{order.reference}</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Virtual address order details.</p>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <Link href={route("admin.virtual-address.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to virtual address orders
        </Link>
        <div className="flex gap-2">
          {(displayStatus === "expiring_soon" || displayStatus === "expired") && (
            <button onClick={renew} className="rounded-xl bg-[#EAE9F4] px-4 py-2 text-[13px] font-semibold text-[#373461]">
              Renew
            </button>
          )}
          <button onClick={destroyOrder} className="rounded-xl border border-[#B3261E]/20 px-4 py-2 text-[13px] font-semibold text-[#B3261E]">
            Delete
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <div className="text-[20px] font-semibold text-[#0A1F1C]">{order.reference}</div>
            <div className="text-[13px] text-[#0A1F1C]/50">
              Created {formatDate(order.created_at)}
            </div>
          </div>
          <StatusBadge label={displayStatus} tone={STATUS_TONE[displayStatus]} />
        </div>

        <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Client">{order.client?.name}</Field>
          <Field label="Engagement">{order.engagement?.reference ?? "Standalone"}</Field>
          <Field label="Advisor">{order.advisor?.title ?? "Unassigned"}</Field>
          <Field label="Plan">
            <span className="capitalize">{details.plan}</span>
          </Field>
          <Field label="Service">{order.service?.name}</Field>
          <Field label="Amount">₦{Number(order.amount).toLocaleString()}</Field>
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
            ) : "Unassigned"}
          </Field>
          <Field label="Start date">{formatDate(details.start_date)}</Field>
          <Field label="End date">{formatDate(details.end_date)}</Field>
          <Field label="Paid">{order.paid ? "Yes" : "No"}</Field>
          <Field label="Auto-renew">{details.auto_renew ? "Yes" : "No"}</Field>
          <Field label="Mail forwarding">{details.mail_forwarding_enabled ? "Enabled" : "Disabled"}</Field>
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

Show.layout = {
  breadcrumbs: [
    { title: "Virtual address", href: "/admin/virtual-address" },
    { title: "Order details", href: "#" },
  ],
};
