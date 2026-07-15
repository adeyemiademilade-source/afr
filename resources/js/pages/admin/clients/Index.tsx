import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";

import { route } from "ziggy-js";
import clients from "@/routes/admin/clients";
import { BookOpen, Edit, Eye, View, ViewIcon } from "lucide-react";

const KYC_TONE = { pending: "gray", submitted: "gold", verified: "green", rejected: "red" };

export default function Index({ clients, filters }: { clients: any; filters: any }) {
  const [search, setSearch] = useState(filters.search || "");
  const [editing, setEditing] = useState(null);
  const form = useForm({ name: "", phone: "", location: "", kyc_status: "pending" });

  function applyFilters(next = {}) {
    router.get(route("admin.clients.index"), { search, kyc_status: filters.kyc_status, ...next }, { preserveState: true });
  }

  function openEdit(client) {
    setEditing(client);
    form.setData({
      name: client.name,
      phone: client.phone || "",
      location: client.location || "",
      kyc_status: client.kyc_status,
    });
  }

  function submitEdit(e) {
    e.preventDefault();
  
    // Guard clause: If there is no active client being edited, do nothing
    if (!editing) return; 

    // Capture the ID in a local variable so it remains stable
    const clientId = editing.id;

    form.patch(route("admin.clients.update", clientId), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  return (
    <>
      
      <Head title="Clients" />

      <div className="mb-4 flex items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applyFilters()}
          placeholder="Search name or email…"
          className="w-64 rounded-xl border border-[#0A1F1C]/12 bg-white px-3.5 py-2 text-[13.5px] outline-none focus:border-blue-500"
        />
        <select
          value={filters.kyc_status || ""}
          onChange={(e) => applyFilters({ kyc_status: e.target.value })}
          className="rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px]"
        >
          <option value="">All KYC statuses</option>
          {Object.keys(KYC_TONE).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">KYC</th>
              <th className="px-4 py-3">Engagements</th>
              <th className="px-4 py-3">LTV</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {clients.data.map((c) => (
              <tr key={c.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3 font-medium">{c.reference}</td>
                <td className="px-4 py-3">
                  <div>{c.name}</div>
                  <div className="text-[12px] text-[#0A1F1C]/40">{c.email}</div>
                </td>
                <td className="px-4 py-3">{c.location || "—"}</td>
                <td className="px-4 py-3"><StatusBadge label={c.kyc_status} tone={KYC_TONE[c.kyc_status]} /></td>
                <td className="px-4 py-3">{c.engagements_count}</td>
                <td className="px-4 py-3">₦{Number(c.lifetime_value).toLocaleString()}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-3">
                    <button 
                      onClick={() => openEdit(c)} 
                      className="font-semibold text-[#0A1F1C]/60"
                      title={`Edit ${c.name}`}  
                    >
                        <Edit size={16} />
                    </button>
                    <Link 
                      href={route("admin.clients.show", c.id)} 
                      className="font-semibold text-[#0F3D2E]"
                      title={`View ${c.name}`}
                    >
                      <Eye size={16} />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination paginator={clients} />

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-3">
            <input value={form.data.name} onChange={(e) => form.setData("name", e.target.value)} placeholder="Name" className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
            <input value={form.data.phone} onChange={(e) => form.setData("phone", e.target.value)} placeholder="Phone" className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
            <input value={form.data.location} onChange={(e) => form.setData("location", e.target.value)} placeholder="Location" className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]" />
            <select value={form.data.kyc_status} onChange={(e) => form.setData("kyc_status", e.target.value)} className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px]">
              {Object.keys(KYC_TONE).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button disabled={form.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
              {form.processing ? "Saving…" : "Save changes"}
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
            title: 'Clients',
            href: "",
        }, 
    ],
};