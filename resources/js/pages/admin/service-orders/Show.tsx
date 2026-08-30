import { Head, Link, router, useForm } from "@inertiajs/react";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import Modal from "@/components/admin/modal";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";
import StatusBadge from "@/components/admin/status-badge";
import { Pencil, Trash2, Truck } from "lucide-react";
import { documentTypeLabel } from "@/lib/document-requirements";

const STATUSES = ["pending_payment", "in_progress", "completed", "cancelled"];

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

const DOCUMENT_STATUS_TONE: Record<string, string> = {
  pending: "gray",
  approved: "green",
  rejected: "red",
};

interface Advisor {
  id: number;
  name: string;
}

interface Vendor {
  id: number;
  name: string;
}

interface Payment {
  id: number;
  status: string;
  amount?: number;
  meta?: { submitted_transaction_ref?: string };
}

interface DocumentItem {
  id: number;
  type: string;
  description: string | null;
  status: string;
  original_filename?: string | null;
  created_at: string;
}

interface ServiceOrder {
  id: number;
  reference: string;
  status: string;
  amount: number | null;
  paid: boolean;
  notes: string | null;
  created_at: string;
  client?: { id: number; name: string };
  advisor?: { id: number; user?: { id: number; name: string } } | null;
  service?: { id: number; name: string; price: number | null };
  engagement?: { id: number; reference: string } | null;
  payments?: Payment[];
  documents?: DocumentItem[];
  vendor_assignment?: { id: number; status?: string; vendor?: Vendor } | null;
}

interface ShowProps {
  order: ServiceOrder;
  vendors: Vendor[];
  advisors: Advisor[];
}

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

export default function Show({ order, vendors, advisors }: ShowProps) {
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const editForm = useForm({
    status: order.status,
    advisor_id: order.advisor?.id ? String(order.advisor.id) : "",
    notes: order.notes || "",
    amount: order.amount == null ? "" : String(order.amount),
  });

  const assignForm = useForm({
    assignable_type: "service-order",
    assignable_id: String(order.id),
    vendor_id: order.vendor_assignment?.vendor?.id ? String(order.vendor_assignment.vendor.id) : "",
  });

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Only send 'amount' once staff has actually entered a quote — see
    // the matching comment in service-orders/Index.tsx.
    editForm.transform((data) => (data.amount === "" ? { status: data.status, advisor_id: data.advisor_id, notes: data.notes } : data));

    editForm.patch(route("admin.service-orders.update", order.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(false),
    });
  }

  function submitAssign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    assignForm.post(route("admin.job-assignments.store"), {
      preserveScroll: true,
      onSuccess: () => setAssigning(false),
    });
  }

  function confirmPayment(payment: Payment) {
    if (confirm("Confirm this payment as received?")) {
      router.patch(route("admin.payments.confirm", payment.id), {}, { preserveScroll: true });
    }
  }

  function destroy() {
    if (confirm(`Delete service order ${order.reference}? This can't be undone.`)) {
      router.delete(route("admin.service-orders.destroy", order.id));
    }
  }

  const pendingPayment = order.payments?.find((p) => p.status === "pending");
  const successfulPayment = order.payments?.find((p) => p.status === "success");

  return (
    <>
      <Head title={`Service Order — ${order.reference}`} />

      <div className="mb-4">
        <Link href={route("admin.service-orders.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to service orders
        </Link>
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <div className="text-[20px] font-semibold text-[#0A1F1C]">{order.reference}</div>
            <div className="text-[13px] text-[#0A1F1C]/50">Requested {formatDate(order.created_at)}</div>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge label={order.status} tone={STATUS_TONE[order.status]} />
            <button
              onClick={() => setAssigning(true)}
              title="Assign vendor"
              aria-label="Assign vendor"
              className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
            >
              <Truck size={18} />
            </button>
            <button
              onClick={() => setEditing(true)}
              title="Edit service order"
              aria-label="Edit service order"
              className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
            >
              <Pencil size={18} />
            </button>
            <button
              onClick={destroy}
              title="Delete service order"
              aria-label="Delete service order"
              className="text-[#B3401F] hover:text-[#8f3118]"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        {!order.paid && order.status === "pending_payment" && order.amount == null && (
          <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
            <div className="mb-1 text-[13px] font-semibold text-[#8A6D1D]">Awaiting quote</div>
            <p className="text-[12.5px] text-[#0A1F1C]/50">
              This is a quote-per-job service. Edit the order to set the amount once you've assessed the work — the
              client will be notified and can then pay.
            </p>
          </div>
        )}

        {!order.paid && order.status === "pending_payment" && order.amount != null && (
          <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
            <div className="mb-3 text-[13px] font-semibold text-[#0A1F1C]/70">
              Awaiting payment — ₦{Number(order.amount).toLocaleString()} due.
            </div>

            {pendingPayment ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13.5px] font-semibold text-[#8A6D1D]">Awaiting confirmation</p>
                  <p className="mt-1 text-[12px] text-[#0A1F1C]/50">
                    Ref submitted: {pendingPayment.meta?.submitted_transaction_ref ?? "—"}
                  </p>
                </div>
                <button
                  onClick={() => confirmPayment(pendingPayment)}
                  className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                >
                  Confirm payment
                </button>
              </div>
            ) : (
              <p className="text-[13px] text-[#0A1F1C]/50">No payment has been submitted for this order yet.</p>
            )}
          </div>
        )}

        <div className="mb-6 grid grid-cols-2 gap-6 border-t border-[#0A1F1C]/8 pt-6 sm:grid-cols-3">
          <Field label="Client">{order.client?.name}</Field>
          <Field label="Service">{order.service?.name}</Field>
          <Field label="Amount">{order.amount == null ? "Awaiting quote" : `₦${Number(order.amount).toLocaleString()}`}</Field>
          <Field label="Engagement">{order.engagement?.reference ?? "Standalone"}</Field>
          <Field label="Advisor">{order.advisor?.user?.name ?? "Not assigned"}</Field>
          <Field label="Vendor">
            {order.vendor_assignment?.vendor?.name ?? "Not assigned"}
            {order.vendor_assignment?.status && (
              <span className="ml-1 text-[12px] capitalize text-[#0A1F1C]/50">
                ({order.vendor_assignment.status.replace(/_/g, " ")})
              </span>
            )}
          </Field>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-6 border-t border-[#0A1F1C]/8 pt-6 sm:grid-cols-3">
          <Field label="Paid">
            {order.paid ? (
              <div className="flex items-center gap-2">
                <span>Yes</span>
                {successfulPayment && (
                  <a
                    href={route("admin.payments.invoice.download", successfulPayment.id)}
                    className="text-[12px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C] hover:underline"
                  >
                    Download invoice
                  </a>
                )}
              </div>
            ) : (
              "No"
            )}
          </Field>
        </div>

        {/* Documents — collected at wizard submission (required slots +
            client-added extras) or afterward via the order's own upload
            flow. Description shown as the primary label for client-added
            extras (which have no predefined type to fall back on);
            required-slot documents show their type via documentTypeLabel,
            same helper the admin depository index uses. */}
        {order.documents && order.documents.length > 0 && (
          <div className="mb-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Documents</div>
            <div className="space-y-2">
              {order.documents.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-xl border border-[#0A1F1C]/8 p-3">
                  <div>
                    <a
                      href={route("admin.documents.preview", d.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[13.5px] font-medium text-[#373461] hover:underline"
                    >
                      {d.description || documentTypeLabel(d.type)}
                    </a>
                    <div className="text-[11px] text-[#0A1F1C]/40">
                      {d.description ? documentTypeLabel(d.type) : formatDate(d.created_at)}
                    </div>
                  </div>
                  <StatusBadge label={d.status} tone={DOCUMENT_STATUS_TONE[d.status]} />
                </div>
              ))}
            </div>
          </div>
        )}

        {order.notes && (
          <div className="border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Notes</div>
            <p className="mt-1 text-[14px] text-[#0A1F1C]/80">{order.notes}</p>
          </div>
        )}
      </div>

      {editing && (
        <Modal title={`Edit ${order.reference}`} onClose={() => setEditing(false)}>
          <form onSubmit={submitEdit} className="space-y-4">
            <FloatingSelect
              id="show-order-status"
              label="Status"
              value={editForm.data.status}
              onChange={(e) => editForm.setData("status", e.target.value)}
              error={editForm.errors.status}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="show-order-advisor"
              label="Advisor"
              value={editForm.data.advisor_id}
              onChange={(e) => editForm.setData("advisor_id", e.target.value)}
              error={editForm.errors.advisor_id}
            >
              <option value="">Not assigned</option>
              {advisors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </FloatingSelect>
            <div>
              <FloatingInput
                id="show-order-amount"
                label={order.amount == null ? "Set quote (₦)" : "Amount (₦)"}
                type="number"
                step="0.01"
                value={editForm.data.amount}
                onChange={(e) => editForm.setData("amount", e.target.value)}
                error={editForm.errors.amount}
              />
              {order.amount == null && (
                <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
                  This order is on a quote-per-job service. Set the amount once you've assessed the work.
                </p>
              )}
            </div>
            <FloatingTextarea
              id="show-order-notes"
              label="Notes"
              rows={3}
              value={editForm.data.notes}
              onChange={(e) => editForm.setData("notes", e.target.value)}
              error={editForm.errors.notes}
            />
            <button disabled={editForm.processing} className="w-full rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}

      {assigning && (
        <Modal title={`Assign vendor — ${order.reference}`} onClose={() => setAssigning(false)}>
          <form onSubmit={submitAssign} className="space-y-4">
            <FloatingSelect
              id="show-order-vendor"
              label="Vendor"
              value={assignForm.data.vendor_id}
              onChange={(e) => assignForm.setData("vendor_id", e.target.value)}
              error={assignForm.errors.vendor_id}
            >
              <option value="">Select vendor…</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </FloatingSelect>
            <button disabled={assignForm.processing} className="w-full rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
              {assignForm.processing ? "Saving…" : "Assign vendor"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}