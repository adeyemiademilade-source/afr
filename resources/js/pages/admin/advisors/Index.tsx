import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";

import { route } from "ziggy-js";

const STATUS_OPTIONS = ["active", "inactive", "suspended"];
const STATUS_COLOR = { active: "#0B6E4F", inactive: "rgba(10,31,28,0.5)", suspended: "#B3401F" };

export default function Index({ advisors }: { advisors: any }) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);

  const createForm = useForm({ name: "", email: "", title: "", department: "", location: "", max_cases: 20 });
  const editForm = useForm({ title: "", department: "", location: "", status: "active", max_cases: 20 });

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.advisors.store"), {
      onSuccess: () => { createForm.reset(); setCreating(false); },
    });
  }

  function openEdit(advisor: any) {
    setEditing(advisor);
    editForm.setData({
      title: advisor.title,
      department: advisor.department || "",
      location: advisor.location || "",
      status: advisor.status,
      max_cases: advisor.max_cases,
    });
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: If there is no active client being edited, do nothing
    
    editForm.patch(route("admin.advisors.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(advisor: any) {
    if (confirm(`Remove ${advisor.reference}? This can't be undone.`)) {
      router.delete(route("admin.advisors.destroy", advisor.id), { preserveScroll: true });
    }
  }

  return (
    <>
        <Head title="Advisors" />

        <div className="mb-4 flex justify-end">
            <button onClick={() => setCreating(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
            Add advisor
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Caseload</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {advisors.map((a) => (
                <tr key={a.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3 font-medium">{a.reference}</td>
                    <td className="px-4 py-3">{a.title}</td>
                    <td className="px-4 py-3">{a.department || "—"}</td>
                    <td className="px-4 py-3">{a.active_engagements_count} / {a.max_cases}</td>
                    <td className="px-4 py-3">
                    <span className="text-[13px] font-semibold" style={{ color: STATUS_COLOR[a.status] }}>{a.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3">
                        <button onClick={() => openEdit(a)} className="font-semibold text-[#0A1F1C]/60">Edit</button>
                        <button onClick={() => destroy(a)} className="font-semibold text-[#B3401F]">Delete</button>
                    </div>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>

        {creating && (
            <Modal title="Add advisor" onClose={() => setCreating(false)}>
            <form onSubmit={submitCreate} className="grid grid-cols-2 gap-3">
                <input placeholder="Full name" value={createForm.data.name} onChange={(e) => createForm.setData("name", e.target.value)} className="col-span-2 rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <input placeholder="Email" type="email" value={createForm.data.email} onChange={(e) => createForm.setData("email", e.target.value)} className="col-span-2 rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <input placeholder="Title" value={createForm.data.title} onChange={(e) => createForm.setData("title", e.target.value)} className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <input placeholder="Department" value={createForm.data.department} onChange={(e) => createForm.setData("department", e.target.value)} className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <input placeholder="Location" value={createForm.data.location} onChange={(e) => createForm.setData("location", e.target.value)} className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <input placeholder="Max cases" type="number" value={createForm.data.max_cases} onChange={(e) => createForm.setData("max_cases", e.target.value)} className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <button disabled={createForm.processing} className="col-span-2 rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
                {createForm.processing ? "Saving…" : "Save advisor"}
                </button>
            </form>
            </Modal>
        )}

        {editing && (
            <Modal title={`Edit ${editing.reference}`} onClose={() => setEditing(null)}>
            <form onSubmit={submitEdit} className="space-y-3">
                <input placeholder="Title" value={editForm.data.title} onChange={(e) => editForm.setData("title", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <input placeholder="Department" value={editForm.data.department} onChange={(e) => editForm.setData("department", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <input placeholder="Location" value={editForm.data.location} onChange={(e) => editForm.setData("location", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <select value={editForm.data.status} onChange={(e) => editForm.setData("status", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]">
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input placeholder="Max cases" type="number" value={editForm.data.max_cases} onChange={(e) => editForm.setData("max_cases", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <button disabled={editForm.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
                {editForm.processing ? "Saving…" : "Save changes"}
                </button>
            </form>
            </Modal>
        )}
    </>
  );
}

Index.layout = {
    breadcrumbs: [
        {
            title: 'Advisors',
            href: route("admin.advisors.index"),
        },
    ],
};