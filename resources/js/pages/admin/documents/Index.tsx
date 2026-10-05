import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import React, { Fragment, useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import { documentTypeLabel } from "@/lib/document-requirements";

const STATUS_TONE: Record<string, string> = { pending: "gray", approved: "green", rejected: "red" };

// Order-type filter uses the same 'engagement' / 'service-order' aliases
// as Document::DOCUMENTABLE_TYPES and Payment::PAYABLE_TYPES.
const DOCUMENTABLE_TYPE_OPTIONS = [
  { value: "engagement", label: "Business Registration" },
  { value: "service-order", label: "Service Order" },
];

interface OrderSummary {
  type: "engagement" | "service-order";
  type_label: string;
  reference: string;
  status: string;
}

export default function Index({ documents, filters, clients, engagements, serviceOrders }: { documents: any; filters: any; clients: any[]; engagements: any[]; serviceOrders: any[] }) {
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [showUpload, setShowUpload] = useState(false);

  // "attach_to" is a single encoded value ("engagement:12" /
  // "service-order:34" / "" for standalone) — kept as one select rather
  // than two, closer to the original single engagement_id picker's UX,
  // then split into documentable_type/documentable_id on submit.
  const uploadForm = useForm({ client_id: "", attach_to: "", type: "", file: null as File | null });

  function applyFilter(next: Partial<{ status: string; documentable_type: string }>) {
    router.get(route("admin.documents.index"), { ...filters, ...next }, { preserveState: true });
  }

  function approve(doc: any) {
    router.patch(route("admin.documents.approve", doc.id), {}, { preserveScroll: true });
  }

  function submitReject(doc: any) {
    router.patch(route("admin.documents.reject", doc.id), { rejection_reason: reason }, {
      preserveScroll: true,
      onSuccess: () => { setRejecting(null); setReason(""); },
    });
  }

  function submitUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const [documentable_type, documentable_id] = uploadForm.data.attach_to
      ? uploadForm.data.attach_to.split(":")
      : [null, null];

    uploadForm.transform((data) => ({
      client_id: data.client_id,
      type: data.type,
      file: data.file,
      ...(documentable_type ? { documentable_type, documentable_id } : {}),
    }));

    uploadForm.post(route("admin.documents.store"), {
      forceFormData: true,
      onSuccess: () => { uploadForm.reset(); setShowUpload(false); },
    });
  }

  const relevantEngagements = engagements?.filter((e) => !uploadForm.data.client_id || e.client_id == uploadForm.data.client_id);
  const relevantServiceOrders = serviceOrders?.filter((o) => !uploadForm.data.client_id || o.client_id == uploadForm.data.client_id);

  return (
    <>
        <Head title="Documents" />

        <div className="mb-3 md:mb-5">
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Documents</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                Documents uploaded for client engagements and service orders, awaiting review.
            </p>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
            <div className="flex items-center gap-2">
              <select value={filters.status || ""} onChange={(e) => applyFilter({ status: e.target.value })} className="input w-auto">
              <option value="">All statuses</option>
              {Object.keys(STATUS_TONE).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={filters.documentable_type || ""} onChange={(e) => applyFilter({ documentable_type: e.target.value })} className="input w-auto">
              <option value="">All order types</option>
              {DOCUMENTABLE_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <button onClick={() => setShowUpload(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            Upload document
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <ResponsiveTable>
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Order status</th>
                <th className="px-4 py-3">Document status</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {documents?.data?.map((d: any) => {
                  const order: OrderSummary | null = d.order_summary;
                  return (
                  <Fragment key={d.id}>
                  <tr className="border-b border-[#0A1F1C]/6 last:border-0">
                      <td data-cell="title" className="px-4 py-3 font-medium">{d.reference}</td>
                      <td data-cell="meta" data-label="Client" className="px-4 py-3">{d.client?.name}</td>
                      <td data-cell="meta" data-label="Type" className="px-4 py-3">
                        <a
                          href={route("admin.documents.preview", d.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#373461] hover:underline"
                        >
                          {documentTypeLabel(d.type)}
                        </a>
                      </td>
                      <td data-cell="meta" data-label="Order" className="px-4 py-3">
                        {order ? (
                          <>
                            <div className="font-medium">{order.reference}</div>
                            <div className="text-[11px] text-[#0A1F1C]/40">{order.type_label}</div>
                          </>
                        ) : "Standalone"}
                      </td>
                      <td data-cell="meta" data-label="Order status" className="px-4 py-3 capitalize text-[#0A1F1C]/70">
                        {order ? order.status.replace(/_/g, " ") : "—"}
                      </td>
                      <td data-cell="status" className="px-4 py-3"><StatusBadge label={d.status} tone={STATUS_TONE[d.status]} /></td>
                      <td data-cell="actions" className="px-4 py-3 text-right">
                      {d.status === "pending" && (
                          <div className="hidden justify-end gap-2 md:flex">
                          <button onClick={() => approve(d)} className="rounded-lg bg-[#EAE9F4] px-2.5 py-1 text-[12px] font-semibold text-[#373461]">Approve</button>
                          <button onClick={() => setRejecting(rejecting === d.id ? null : d.id)} className="rounded-lg bg-[#FBEEE9] px-2.5 py-1 text-[12px] font-semibold text-[#B3401F]">Reject</button>
                          </div>
                      )}
                      {/* Phones: Approve / Reject live in the "⋯" menu. */}
                      <RowMenu
                          label={`Actions for ${d.reference}`}
                          actions={[
                              { label: "Approve", hidden: d.status !== "pending", onClick: () => approve(d) },
                              { label: "Reject", tone: "danger", hidden: d.status !== "pending", onClick: () => setRejecting(rejecting === d.id ? null : d.id) },
                          ]}
                      />
                      </td>
                  </tr>
                  {rejecting === d.id && (
                  <tr data-rt-detail className="border-b border-[#0A1F1C]/6 bg-[#0A1F1C]/[0.02]">
                      <td colSpan={7} className="px-4 py-3">
                          <div className="flex flex-wrap justify-end gap-2">
                          <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Rejection reason" className="min-w-0 flex-1 rounded-lg border border-[#0A1F1C]/12 px-2 py-1 text-[12px] md:max-w-xs" />
                          <button onClick={() => submitReject(d)} disabled={!reason} className="rounded-lg bg-[#B3401F] px-2.5 py-1 text-[12px] font-semibold text-white disabled:opacity-40">Confirm</button>
                          </div>
                      </td>
                  </tr>
                  )}
                  </Fragment>
                  );
                })}
            </tbody>
            </ResponsiveTable>
        </div>

        <Pagination paginator={documents} />

        {showUpload && (
            <Modal title="Upload document" onClose={() => setShowUpload(false)}>
            <form onSubmit={submitUpload} className="space-y-3">
                <select value={uploadForm.data.client_id} onChange={(e) => { uploadForm.setData("client_id", e.target.value); uploadForm.setData("attach_to", ""); }} className="input">
                <option value="">Select client…</option>
                {clients?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>

                <select value={uploadForm.data.attach_to} onChange={(e) => uploadForm.setData("attach_to", e.target.value)} className="input">
                <option value="">No order (standalone)</option>
                {relevantEngagements?.length > 0 && (
                  <optgroup label="Business Registrations">
                    {relevantEngagements.map((e) => (
                      <option key={`engagement:${e.id}`} value={`engagement:${e.id}`}>{e.reference}</option>
                    ))}
                  </optgroup>
                )}
                {relevantServiceOrders?.length > 0 && (
                  <optgroup label="Service Orders">
                    {relevantServiceOrders.map((o) => (
                      <option key={`service-order:${o.id}`} value={`service-order:${o.id}`}>{o.reference}</option>
                    ))}
                  </optgroup>
                )}
                </select>

                <input placeholder="Document type (e.g. National ID)" value={uploadForm.data.type} onChange={(e) => uploadForm.setData("type", e.target.value)} className="input" />
                <input type="file" onChange={(e) => uploadForm.setData("file", e.target.files?.[0] ?? null)} className="input" />
                {uploadForm.errors.file && <p className="text-[12px] font-medium text-[#B3401F]">{uploadForm.errors.file}</p>}
                <button disabled={uploadForm.processing} className="btn-primary">{uploadForm.processing ? "Uploading…" : "Upload"}</button>
            </form>
            </Modal>
        )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Documents", href: "/admin/documents" },
  ],
};
