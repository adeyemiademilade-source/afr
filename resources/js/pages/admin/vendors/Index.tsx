import { useState, FormEvent } from "react";
import { Head, router } from "@inertiajs/react";
import { route } from "ziggy-js";

type LinkedUser = { id: number; name: string; email: string };

type Vendor = {
  id: number;
  user_id: number | null;
  user: LinkedUser | null;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  category: string | null;
  service_type: string | null;
  payment_term: string | null;
  notes: string | null;
  is_active: boolean;
};

const emptyForm = {
  user_id: "",
  name: "",
  contact_name: "",
  email: "",
  phone: "",
  address: "",
  category: "",
  service_type: "",
  payment_term: "",
  notes: "",
};

export default function VendorsIndex({ vendors, linkableUsers }: { vendors: Vendor[]; linkableUsers: LinkedUser[] }) {
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(vendor: Vendor) {
    setEditing(vendor);
    setForm({
      user_id: vendor.user_id ? String(vendor.user_id) : "",
      name: vendor.name,
      contact_name: vendor.contact_name ?? "",
      email: vendor.email ?? "",
      phone: vendor.phone ?? "",
      address: vendor.address ?? "",
      category: vendor.category ?? "",
      service_type: vendor.service_type ?? "",
      payment_term: vendor.payment_term ?? "",
      notes: vendor.notes ?? "",
    });
    setShowForm(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (editing) {
      router.patch(route("admin.vendors.update", editing.id), form, {
        preserveScroll: true,
        onSuccess: () => setShowForm(false),
      });
    } else {
      router.post(route("admin.vendors.store"), form, {
        preserveScroll: true,
        onSuccess: () => setShowForm(false),
      });
    }
  }

  function handleDelete(vendor: Vendor) {
    if (!confirm(`Remove ${vendor.name}? This can't be undone.`)) return;
    router.delete(route("admin.vendors.destroy", vendor.id), { preserveScroll: true });
  }

  function handleCreateLogin(vendor: Vendor) {
    const email = window.prompt(`Email address for ${vendor.name}'s login:`, vendor.email ?? "");
    if (!email) return;
    router.post(
      route("admin.vendors.create-login", vendor.id),
      { email, name: vendor.contact_name || vendor.name },
      { preserveScroll: true }
    );
  }

  return (
    <>
      <Head title="Vendors" />

      <div className="mb-4 flex items-start justify-between">
        <div>
          <div className="text-[20px] font-semibold text-[#0A1F1C]">Vendors</div>
          <div className="text-[13px] text-[#0A1F1C]/50">
            Vendor company and contact records.
          </div>
        </div>
        <button
          onClick={openCreate}
          className="rounded-xl bg-blue-500 px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-blue-600"
        >
          Add vendor
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-6 rounded-2xl border border-[#0A1F1C]/8 bg-white p-5"
        >
          <div className="mb-3 text-[14px] font-semibold text-[#0A1F1C]">
            {editing ? `Edit ${editing.name}` : "New vendor"}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={form.user_id}
              onChange={(e) => setForm({ ...form, user_id: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px] sm:col-span-2"
            >
              <option value="">No linked user account</option>
              {linkableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} — {u.email}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Vendor name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px]"
            />
            <input
              placeholder="Contact name"
              value={form.contact_name}
              onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px]"
            />
            <input
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px]"
            />
            <input
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px]"
            />
            <input
              placeholder="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px] sm:col-span-2"
            />
            <input
              placeholder="Category (e.g. printing, design)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px]"
            />
            <input
              placeholder="Service type"
              value={form.service_type}
              onChange={(e) => setForm({ ...form, service_type: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px]"
            />
            <input
              placeholder="Payment term (e.g. Net 30)"
              value={form.payment_term}
              onChange={(e) => setForm({ ...form, payment_term: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px] sm:col-span-2"
            />
            <textarea
              placeholder="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px] sm:col-span-2"
              rows={2}
            />
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-blue-500 px-4 py-2 text-[13px] font-semibold text-white hover:bg-blue-600"
            >
              {editing ? "Save changes" : "Add vendor"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg px-4 py-2 text-[13px] font-medium text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/5"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Linked user</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {vendors.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[#0A1F1C]/40">
                  No vendors yet. Add one to get started.
                </td>
              </tr>
            )}
            {vendors.map((v) => (
              <tr key={v.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3 font-medium text-[#0A1F1C]">{v.name}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/70">
                  {v.user ? (
                    v.user.name
                  ) : (
                    <button
                      onClick={() => handleCreateLogin(v)}
                      className="text-[12px] font-medium text-blue-600 hover:underline"
                    >
                      Create login
                    </button>
                  )}
                </td>
                <td className="px-4 py-3 text-[#0A1F1C]/70">{v.category ?? "—"}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/70">{v.contact_name ?? "—"}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/70">{v.email ?? "—"}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/70">{v.phone ?? "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      v.is_active
                        ? "bg-[#0B6E4F]/10 text-[#0B6E4F]"
                        : "bg-[#0A1F1C]/8 text-[#0A1F1C]/50"
                    }`}
                  >
                    {v.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => openEdit(v)}
                    className="mr-3 text-[12.5px] font-medium text-blue-600 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(v)}
                    className="text-[12.5px] font-medium text-[#B3401F] hover:underline"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}