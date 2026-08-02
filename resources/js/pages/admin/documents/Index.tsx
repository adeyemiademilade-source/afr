import { Head, router, useForm } from "@inertiajs/react";
import React, { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import AdminLayout from "@/layouts/admin/layout";
import StatusBadge from "@/components/admin/status-badge";
import { documentTypeLabel } from "@/lib/document-requirements";

const STATUS_TONE = { pending: "gray", approved: "green", rejected: "red" };

export default function Index({ documents, filters, clients, engagements }: { documents: any[], filters: any; clients: any[]; engagements: any[] }) {
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [showUpload, setShowUpload] = useState(false);

  const uploadForm = useForm({ client_id: "", engagement_id: "", type: "", file: null });

  function applyFilter(status: any) {
    router.get(route("admin.documents.index"), { status }, { preserveState: true });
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
    if(!uploadForm) return;
    uploadForm.post(route("admin.documents.store"), {
      forceFormData: true,
      onSuccess: () => { uploadForm.reset(); setShowUpload(false); },
    });
  }

  const relevantEngagements = engagements?.filter((e) => !uploadForm.data.client_id || e.client_id == uploadForm.data.client_id);

  return (
    <>
        <Head title="Documents" />

        <div className="mb-4 flex items-center justify-between gap-3">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {Object.keys(STATUS_TONE).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowUpload(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
            Upload document
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Engagement</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {documents?.data?.map((d) => (
                <tr key={d.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3 font-medium">{d.reference}</td>
                    <td className="px-4 py-3">{d.client?.name}</td>
                    <td className="px-4 py-3">
                      <a
                        href={route("admin.documents.preview", d.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#0B6E4F] hover:underline"
                      >
                        {documentTypeLabel(d.type)}
                      </a>
                    </td>
                    <td className="px-4 py-3">{d.engagement?.reference || "—"}</td>
                    <td className="px-4 py-3"><StatusBadge label={d.status} tone={STATUS_TONE[d.status]} /></td>
                    <td className="px-4 py-3 text-right">
                    {d.status === "pending" && (
                        <div className="flex justify-end gap-2">
                        <button onClick={() => approve(d)} className="rounded-lg bg-[#EAF4EF] px-2.5 py-1 text-[12px] font-semibold text-[#0B6E4F]">Approve</button>
                        <button onClick={() => setRejecting(rejecting === d.id ? null : d.id)} className="rounded-lg bg-[#FBEEE9] px-2.5 py-1 text-[12px] font-semibold text-[#B3401F]">Reject</button>
                        </div>
                    )}
                    {rejecting === d.id && (
                        <div className="mt-2 flex justify-end gap-2">
                        <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Rejection reason" className="rounded-lg border border-[#0A1F1C]/12 px-2 py-1 text-[12px]" />
                        <button onClick={() => submitReject(d)} disabled={!reason} className="rounded-lg bg-[#B3401F] px-2.5 py-1 text-[12px] font-semibold text-white disabled:opacity-40">Confirm</button>
                        </div>
                    )}
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>

        <Pagination paginator={documents} />

        {showUpload && (
            <Modal title="Upload document" onClose={() => setShowUpload(false)}>
            <form onSubmit={submitUpload} className="space-y-3">
                <select value={uploadForm.data.client_id} onChange={(e) => uploadForm.setData("client_id", e.target.value)} className="input">
                <option value="">Select client…</option>
                {clients?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={uploadForm.data.engagement_id} onChange={(e) => uploadForm.setData("engagement_id", e.target.value)} className="input">
                <option value="">No engagement (standalone)</option>
                {relevantEngagements?.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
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