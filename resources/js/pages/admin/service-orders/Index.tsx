import { Head, Link, router, useForm } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { FormEvent, useMemo, useState } from "react";
import { Eye, Pencil, Trash2, Truck } from "lucide-react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";
import StatusBadge from "@/components/admin/status-badge";
import { route } from "ziggy-js";
import { AssignmentTermsFields, today } from "@/components/admin/assignment-terms";
import { vendorsForOrder, VendorOption } from "@/lib/vendors";

const STATUSES = ["pending_payment", "in_progress", "completed", "cancelled"];

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

interface Client {
  id: number;
  name: string;
}

interface Engagement {
  id: number;
  reference: string;
  client_id: number;
}

interface ServiceOption {
  id: number;
  name: string;
  price: number | null;
}

interface Vendor extends VendorOption {}

interface Advisor {
  id: number;
  name: string;
}

interface VendorAssignment {
  id: number;
  status?: string;
  vendor?: Vendor;
}

interface ServiceOrder {
  id: number;
  reference: string;
  status: string;
  amount: number | null;
  paid: boolean;
  refunded?: boolean;
  notes: string | null;
  created_at: string;
  client?: Client;
  advisor?: { id: number; user?: { id: number; name: string } } | null;
  service?: { id: number; name: string; price: number | null; service_type_id?: number | null };
  vendor_assignment?: VendorAssignment | null;
}

interface Paginated<T> {
  data: T[];
  links: { url: string | null; label: string; active: boolean }[];
  from: number | null;
  to: number | null;
  total: number;
  last_page: number;
  current_page: number;
}

interface IndexProps {
  orders: Paginated<ServiceOrder>;
  filters: { status?: string };
  clients: Client[];
  engagements: Engagement[];
  services: ServiceOption[];
  vendors: Vendor[];
  advisors: Advisor[];
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Reference", key: "reference" },
  { label: "Client", key: "client", format: (row: ServiceOrder) => row.client?.name ?? "—" },
  { label: "Service", key: "service", format: (row: ServiceOrder) => row.service?.name ?? "—" },
  { label: "Amount", key: "amount", format: (row: ServiceOrder) => (row.amount == null ? "Awaiting quote" : `₦${Number(row.amount).toLocaleString()}`) },
  { label: "Paid", key: "paid", format: (row: ServiceOrder) => (row.paid ? "Yes" : row.refunded ? "Refunded" : "No") },
  { label: "Status", key: "status", format: (row: ServiceOrder) => row.status.replace(/_/g, " ") },
  { label: "Advisor", key: "advisor", format: (row: ServiceOrder) => row.advisor?.user?.name ?? "—" },
  { label: "Vendor", key: "vendor", format: (row: ServiceOrder) => row.vendor_assignment?.vendor?.name ?? "—" },
];

export default function Index({ orders, filters, clients, engagements, services, vendors, advisors }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ServiceOrder | null>(null);
  const [assigning, setAssigning] = useState<ServiceOrder | null>(null);
  const [status, setStatus] = useState(filters.status ?? "");

  const createForm = useForm({
    client_id: "",
    engagement_id: "",
    service_id: "",
    notes: "",
  });

  const editForm = useForm({
    status: "pending_payment",
    advisor_id: "",
    notes: "",
    amount: "",
  });

  const assignForm = useForm({
    assignable_type: "service-order",
    assignable_id: "",
    vendor_id: "",
    due_at: "",
    scope_notes: "",
  });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.service-orders.store"), {
      onSuccess: () => {
        createForm.reset();
        setCreating(false);
      },
    });
  }

  function openEdit(order: ServiceOrder) {
    setEditing(order);
    editForm.setData({
      status: order.status,
      advisor_id: order.advisor?.id ? String(order.advisor.id) : "",
      notes: order.notes || "",
      amount: order.amount == null ? "" : String(order.amount),
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: If there is no active order being edited, do nothing

    // Server ignores 'amount' entirely if it isn't present, so drop it
    // when still blank rather than sending an empty string — the field
    // only exists on the request once staff has actually entered a quote.
    editForm.transform((data) => (data.amount === "" ? { status: data.status, advisor_id: data.advisor_id, notes: data.notes } : data));

    editForm.patch(route("admin.service-orders.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function openAssign(order: ServiceOrder) {
    setAssigning(order);
    assignForm.setData({
      assignable_type: "service-order",
      assignable_id: String(order.id),
      vendor_id: order.vendor_assignment?.vendor?.id ? String(order.vendor_assignment.vendor.id) : "",
      due_at: "",
      scope_notes: "",
    });
  }

  function submitAssign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    assignForm.post(route("admin.job-assignments.store"), {
      preserveScroll: true,
      onSuccess: () => setAssigning(null),
    });
  }

  function destroy(order: ServiceOrder) {
    if (confirm(`Delete service order ${order.reference}? This can't be undone.`)) {
      router.delete(route("admin.service-orders.destroy", order.id), { preserveScroll: true });
    }
  }

  function applyFilters(next: Partial<{ status: string }>) {
    router.get(
      route("admin.service-orders.index"),
      { status, ...next },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  const clientEngagements = useMemo(
    () => engagements.filter((e) => String(e.client_id) === String(createForm.data.client_id)),
    [engagements, createForm.data.client_id]
  );

  const selectedService = useMemo(
    () => services.find((s) => String(s.id) === String(createForm.data.service_id)),
    [services, createForm.data.service_id]
  );

  return (
    <>
      <Head title="Service Orders" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Service Orders</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Individual service orders placed by clients, with fulfilment status.
        </p>
      </div>

      {/* Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              applyFilters({ status: e.target.value });
            }}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <ExportControls data={orders.data} columns={EXPORT_COLUMNS} filename="service-orders" title="Service Orders" />
          <button onClick={() => setCreating(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            New order
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference &amp; Client</th>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Advisor</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {orders.data.map((o) => (
              <tr key={o.id} title={attentionTitle(o)} className={`border-b border-[#0A1F1C]/6 last:border-0 ${attentionRow(o)}`}>
                <td data-cell="title" className="px-4 py-3">
                  <Link href={route("admin.service-orders.show", o.id)} className="font-medium hover:underline">
                    {o.reference}
                  </Link>
                  <p data-rt-sub className="text-[#0A1F1C]/50">{o.client?.name ?? "—"}</p>
                </td>
                <td data-cell="meta" data-label="Service" className="px-4 py-3">{o.service?.name ?? "—"}</td>
                <td data-cell="meta" data-label="Amount" className="px-4 py-3">
                  {o.amount == null ? (
                    <p className="font-semibold text-[#8A6D1D]">Awaiting quote</p>
                  ) : (
                    <>
                      <p className="font-semibold">₦{Number(o.amount).toLocaleString()}</p>
                      <p className={`text-[11px] font-semibold ${o.paid ? "text-[#373461]" : o.refunded ? "text-[#8A6D1D]" : "text-[#B3401F]"}`}>
                        {o.paid ? "Paid" : o.refunded ? "Refunded" : "Unpaid"}
                      </p>
                    </>
                  )}
                </td>
                <td data-cell="meta" data-label="Advisor" className="px-4 py-3 text-[#0A1F1C]/50">{o.advisor?.user?.name ?? "Not assigned"}</td>
                <td data-cell="meta" data-label="Vendor" className="px-4 py-3 text-[#0A1F1C]/50">
                  {o.vendor_assignment?.vendor?.name ?? "Not assigned"}
                  {o.vendor_assignment?.status && (
                    <p className="text-[11.5px] capitalize">{o.vendor_assignment.status.replace(/_/g, " ")}</p>
                  )}
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <StatusBadge label={o.status} tone={STATUS_TONE[o.status]} />
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${o.reference}`}
                    actions={[
                      { label: "View service order", icon: <Eye size={16} />, href: route("admin.service-orders.show", o.id) },
                      { label: "Assign vendor", icon: <Truck size={16} />, onClick: () => openAssign(o) },
                      { label: "Edit service order", icon: <Pencil size={16} />, onClick: () => openEdit(o) },
                      { label: "Delete service order", icon: <Trash2 size={16} />, tone: "danger", onClick: () => destroy(o) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={orders} />

      {creating && (
        <Modal title="New service order" onClose={() => setCreating(false)}>
          <form onSubmit={submitCreate} className="space-y-4">
            <FloatingSelect
              id="create-order-client"
              label="Client"
              value={createForm.data.client_id}
              onChange={(e) => createForm.setData("client_id", e.target.value)}
              error={createForm.errors.client_id}
            >
              <option value="">Select client…</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="create-order-engagement"
              label="Engagement (optional)"
              value={createForm.data.engagement_id}
              onChange={(e) => createForm.setData("engagement_id", e.target.value)}
              error={createForm.errors.engagement_id}
            >
              <option value="">No engagement (standalone)</option>
              {clientEngagements.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.reference}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="create-order-service"
              label="Service"
              value={createForm.data.service_id}
              onChange={(e) => createForm.setData("service_id", e.target.value)}
              error={createForm.errors.service_id}
            >
              <option value="">Select service…</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.price == null ? "Quote per job" : `₦${Number(s.price).toLocaleString()}`}
                </option>
              ))}
            </FloatingSelect>
            {selectedService && (
              <p className="text-[12.5px] text-[#0A1F1C]/50">
                {selectedService.price == null
                  ? "This service is quoted per job — the order will be created without an amount until you set one after assessing it."
                  : `Order amount will be ₦${Number(selectedService.price).toLocaleString()}`}
              </p>
            )}
            <FloatingTextarea
              id="create-order-notes"
              label="Notes (optional)"
              rows={2}
              value={createForm.data.notes}
              onChange={(e) => createForm.setData("notes", e.target.value)}
              error={createForm.errors.notes}
            />
            <button disabled={createForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {createForm.processing ? "Saving…" : "Create order"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.reference}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-4">
            <FloatingSelect
              id="edit-order-status"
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
              id="edit-order-advisor"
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
                id="edit-order-amount"
                label={editing.amount == null ? "Set quote (₦)" : "Amount (₦)"}
                type="number"
                step="0.01"
                value={editForm.data.amount}
                onChange={(e) => editForm.setData("amount", e.target.value)}
                error={editForm.errors.amount}
              />
              {editing.amount == null && (
                <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
                  This order is on a quote-per-job service. Set the amount here once you've assessed it — the client
                  will then be able to pay.
                </p>
              )}
            </div>
            <FloatingTextarea
              id="edit-order-notes"
              label="Notes"
              rows={3}
              value={editForm.data.notes}
              onChange={(e) => editForm.setData("notes", e.target.value)}
              error={editForm.errors.notes}
            />
            <button disabled={editForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}

      {assigning && (
        <Modal title={`Assign vendor — ${assigning.reference}`} onClose={() => setAssigning(null)}>
          <form onSubmit={submitAssign} className="space-y-4">
            <FloatingSelect
              id="assign-order-vendor"
              label="Vendor"
              value={assignForm.data.vendor_id}
              onChange={(e) => assignForm.setData("vendor_id", e.target.value)}
              error={assignForm.errors.vendor_id}
            >
              <option value="">Select vendor…</option>
              {vendorsForOrder(vendors, assigning).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </FloatingSelect>
            <AssignmentTermsFields
              idPrefix="assign-order"
              dueAt={assignForm.data.due_at}
              scopeNotes={assignForm.data.scope_notes}
              onDueAt={(v) => assignForm.setData("due_at", v)}
              onScopeNotes={(v) => assignForm.setData("scope_notes", v)}
              errors={assignForm.errors}
              minDate={today()}
            />
            <button disabled={assignForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {assignForm.processing ? "Saving…" : "Assign vendor"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Service orders", href: "/admin/service-orders" },
  ],
};
