import { Head, router, useForm } from "@inertiajs/react";
import { FormEvent, useState } from "react";
import { Pencil, Archive } from "lucide-react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import { FloatingInput, FloatingTextarea } from "@/components/admin/floating-field";

import { route } from "ziggy-js";

interface ServiceType {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  services_count: number;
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
  serviceTypes: Paginated<ServiceType>;
  filters: { search?: string };
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Name", key: "name" },
  { label: "Slug", key: "slug" },
  { label: "Services", key: "services_count" },
  { label: "Status", key: "is_active", format: (row: ServiceType) => (row.is_active ? "Active" : "Inactive") },
];

export default function Index({ serviceTypes, filters }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ServiceType | null>(null);
  const [search, setSearch] = useState(filters.search ?? "");

  const createForm = useForm({ name: "", description: "" });
  const editForm = useForm({ name: "", description: "", is_active: true });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.service-types.store"), {
      onSuccess: () => {
        createForm.reset();
        setCreating(false);
      },
    });
  }

  function openEdit(type: ServiceType) {
    setEditing(type);
    editForm.setData({
      name: type.name,
      description: type.description || "",
      is_active: type.is_active,
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;

    editForm.patch(route("admin.service-types.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(type: ServiceType) {
    if (confirm(`Archive ${type.name}? Services using it keep their reference.`)) {
      router.delete(route("admin.service-types.destroy", type.id), { preserveScroll: true });
    }
  }

  function applySearch() {
    router.get(
      route("admin.service-types.index"),
      { search },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  return (
    <>
      <Head title="Service Types" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applySearch()}
          placeholder="Search service types…"
          className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
        />

        <div className="flex items-center gap-2">
          <ExportControls
            data={serviceTypes.data}
            columns={EXPORT_COLUMNS}
            filename="service-types"
            title="Service Types"
          />
          <button
            onClick={() => setCreating(true)}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white"
          >
            Add service type
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Name &amp; Slug</th>
              <th className="px-4 py-3">Services</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {serviceTypes.data.map((t) => (
              <tr key={t.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3">
                  <p className="font-medium">{t.name}</p>
                  <p className="text-[#0A1F1C]/50">{t.slug}</p>
                </td>
                <td className="px-4 py-3 text-[#0A1F1C]/50">{t.services_count}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      t.is_active ? "bg-[#EAF4EF] text-[#0B6E4F]" : "bg-[#F1F1EF] text-[#0A1F1C]/40"
                    }`}
                  >
                    {t.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => openEdit(t)}
                      title="Edit service type"
                      aria-label="Edit service type"
                      className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => destroy(t)}
                      title="Archive service type"
                      aria-label="Archive service type"
                      className="text-[#B3401F] hover:text-[#8f3118]"
                    >
                      <Archive size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination paginator={serviceTypes} />

      {creating && (
        <Modal title="Add service type" onClose={() => setCreating(false)}>
          <form onSubmit={submitCreate} className="space-y-4">
            <FloatingInput
              id="create-type-name"
              label="Name"
              value={createForm.data.name}
              onChange={(e) => createForm.setData("name", e.target.value)}
              error={createForm.errors.name}
            />
            <FloatingTextarea
              id="create-type-description"
              label="Description"
              rows={3}
              value={createForm.data.description}
              onChange={(e) => createForm.setData("description", e.target.value)}
              error={createForm.errors.description}
            />
            <button
              disabled={createForm.processing}
              className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50"
            >
              {createForm.processing ? "Saving…" : "Save service type"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-4">
            <FloatingInput
              id="edit-type-name"
              label="Name"
              value={editForm.data.name}
              onChange={(e) => editForm.setData("name", e.target.value)}
              error={editForm.errors.name}
            />
            <FloatingTextarea
              id="edit-type-description"
              label="Description"
              rows={3}
              value={editForm.data.description}
              onChange={(e) => editForm.setData("description", e.target.value)}
              error={editForm.errors.description}
            />
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={editForm.data.is_active}
                onChange={(e) => editForm.setData("is_active", e.target.checked)}
              />
              Active (selectable for new services)
            </label>
            <button
              disabled={editForm.processing}
              className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50"
            >
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}