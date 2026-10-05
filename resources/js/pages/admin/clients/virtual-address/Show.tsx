import { Head, Link, router } from "@inertiajs/react";
import { route } from "@/lib/route";
import StatusBadge from "@/components/admin/status-badge";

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
  function requestRenewal() {
    router.patch(route("portal.virtual-address.request-renewal", order.id), {}, { preserveScroll: true });
  }

  return (
    <>
      <Head title={`Virtual Address — ${order.reference}`} />

      <div className="mb-4 flex items-center justify-between">
        <Link href={route("portal.virtual-address.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to my virtual address orders
        </Link>
        {(order.status === "expiring_soon" || order.status === "expired") && (
          <button onClick={requestRenewal} className="rounded-xl bg-[#EAE9F4] px-4 py-2 text-[13px] font-semibold text-[#373461]">
            Request renewal
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <div className="text-[20px] font-semibold text-[#0A1F1C]">{order.reference}</div>
            <div className="text-[13px] text-[#0A1F1C]/50">Requested {formatDate(order.created_at)}</div>
          </div>
          <StatusBadge label={order.status} tone={STATUS_TONE[order.status]} />
        </div>

        {order.status === "pending_payment" && (
          <div className="mb-6 rounded-xl bg-[#0A1F1C]/[0.03] p-3 text-[13px] text-[#0A1F1C]/70">
            This order is awaiting payment confirmation. A location will be assigned once it's confirmed.
          </div>
        )}

        <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Engagement">{order.engagement?.reference ?? "Standalone"}</Field>
          <Field label="Plan">
            <span className="capitalize">{order.plan}</span>
          </Field>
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
            ) : "Not yet assigned"}
          </Field>
          <Field label="Start date">{formatDate(order.start_date)}</Field>
          <Field label="End date">{formatDate(order.end_date)}</Field>
          <Field label="Paid">{order.paid ? "Yes" : "No"}</Field>
          <Field label="Auto-renew">{order.auto_renew ? "Yes" : "No"}</Field>
          <Field label="Mail forwarding">{order.mail_forwarding_enabled ? "Enabled" : "Disabled"}</Field>
        </div>
      </div>
    </>
  );
}