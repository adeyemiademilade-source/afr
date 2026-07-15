import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";

import { route } from "ziggy-js";

const SERVICE_TYPES = [
  "business_name", "private_ltd", "plc", "llp", "ngo_trustee", "trademark",
  "reservation", "tin_vat", "branding", "virtual_address", "digital_marketing",
];
const CYCLES = ["one_time", "monthly", "quarterly", "annual"];

export default function Index({ packages }: { packages: any[] }) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);

  const createForm = useForm({ service_type: SERVICE_TYPES[0], name: "", description: "", price: "", billing_cycle: "one_time" });
  const editForm = useForm({ name: "", description: "", price: "", billing_cycle: "one_time", is_active: true, sort_order: 0 });

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.packages.store"), { onSuccess: () => { createForm.reset(); setCreating(false); } });
  }

  function openEdit(pkg: any) {
    setEditing(pkg);
    editForm.setData({
      name: pkg.name,
      description: pkg.description || "",
      price: pkg.price,
      billing_cycle: pkg.billing_cycle,
      is_active: pkg.is_active,
      sort_order: pkg.sort_order,
    });
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!editing) return; // Guard clause: If there is no active client being edited, do nothing
    
    editForm.patch(route("admin.packages.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(pkg: any) {
    if (confirm(`Archive ${pkg.name}? Historical orders keep referencing it.`)) {
      router.delete(route("admin.packages.destroy", pkg.id), { preserveScroll: true });
    }
  }

  return (
    <>
        <Head title="Packages" />

        <div className="mb-4 flex justify-end">
            <button onClick={() => setCreating(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
            Add package
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {packages.map((p) => (
                <tr key={p.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3 font-medium">{p.reference}</td>
                    <td className="px-4 py-3 text-[#0A1F1C]/50">{p.service_type}</td>
                    <td className="px-4 py-3">{p.name}</td>
                    <td className="px-4 py-3">₦{Number(p.price).toLocaleString()}</td>
                    <td className="px-4 py-3 text-[#0A1F1C]/50">{p.billing_cycle}</td>
                    <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${p.is_active ? "bg-[#EAF4EF] text-[#0B6E4F]" : "bg-[#F1F1EF] text-[#0A1F1C]/40"}`}>
                        {p.is_active ? "Active" : "Inactive"}
                    </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3">
                        <button onClick={() => openEdit(p)} className="font-semibold text-[#0A1F1C]/60">Edit</button>
                        <button onClick={() => destroy(p)} className="font-semibold text-[#B3401F]">Archive</button>
                    </div>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>

        {creating && (
            <Modal title="Add package" onClose={() => setCreating(false)}>
            <form onSubmit={submitCreate} className="space-y-3">
                <select value={createForm.data.service_type} onChange={(e) => createForm.setData("service_type", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]">
                {SERVICE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input placeholder="Name" value={createForm.data.name} onChange={(e) => createForm.setData("name", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <textarea placeholder="Description" value={createForm.data.description} onChange={(e) => createForm.setData("description", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" rows={2} />
                <input placeholder="Price" type="number" value={createForm.data.price} onChange={(e) => createForm.setData("price", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <select value={createForm.data.billing_cycle} onChange={(e) => createForm.setData("billing_cycle", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]">
                {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <button disabled={createForm.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
                {createForm.processing ? "Saving…" : "Save package"}
                </button>
            </form>
            </Modal>
        )}

        {editing && (
            <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
            <form onSubmit={submitEdit} className="space-y-3">
                <input placeholder="Name" value={editForm.data.name} onChange={(e) => editForm.setData("name", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <textarea placeholder="Description" value={editForm.data.description} onChange={(e) => editForm.setData("description", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" rows={2} />
                <input placeholder="Price" type="number" value={editForm.data.price} onChange={(e) => editForm.setData("price", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
                <select value={editForm.data.billing_cycle} onChange={(e) => editForm.setData("billing_cycle", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]">
                {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={editForm.data.is_active} onChange={(e) => editForm.setData("is_active", e.target.checked)} />
                Active (visible for new orders)
                </label>
                <button disabled={editForm.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
                {editForm.processing ? "Saving…" : "Save changes"}
                </button>
            </form>
            </Modal>
        )}
    </>
  );
}
