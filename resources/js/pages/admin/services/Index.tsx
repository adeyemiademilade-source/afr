import { Head, router, useForm } from "@inertiajs/react";
import { FormEvent, useState } from "react";
import { Pencil, Archive, Package as PackageIcon, LucideIcon } from "lucide-react";
import * as Icons from "lucide-react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";

import { route } from "ziggy-js";

/**
 * Resolves a stored icon name (services.icon) to its lucide-react
 * component — same pattern as Browse.tsx / New.tsx's resolveIcon(),
 * duplicated here since no shared component location was established
 * this session. Falls back to a generic package icon when unset or
 * when the name doesn't match a real lucide-react export.
 */
function resolveIcon(name: string | null | undefined): LucideIcon {
  if (!name) return PackageIcon;
  const icon = (Icons as unknown as Record<string, LucideIcon>)[name];
  return icon ?? PackageIcon;
}

interface ServiceType {
  id: number;
  name: string;
}

interface Service {
  id: number;
  reference: string;
  name: string;
  icon: string | null;
  description: string | null;
  price: number | null;
  is_active: boolean;
  sort_order: number;
  service_type_id: number | null;
  service_type?: ServiceType | null;
  packages_count: number;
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

interface Analytics {
  total: number;
  active: number;
  inactive: number;
  average_price: number;
  most_used: { name: string; reference: string; packages_count: number } | null;
}

interface IndexProps {
  services: Paginated<Service>;
  serviceTypes: ServiceType[];
  filters: { search?: string; service_type_id?: string };
  analytics: Analytics;
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Reference", key: "reference" },
  { label: "Name", key: "name" },
  { label: "Icon", key: "icon", format: (row: Service) => row.icon ?? "—" },
  { label: "Type", key: "service_type", format: (row: Service) => row.service_type?.name ?? "—" },
  { label: "Price", key: "price", format: (row: Service) => (row.price == null ? "Quote per job" : `₦${Number(row.price).toLocaleString()}`) },
  { label: "Packages", key: "packages_count" },
  { label: "Status", key: "is_active", format: (row: Service) => (row.is_active ? "Active" : "Inactive") },
];

/** Text input for a lucide-react icon name, with a live resolved preview. */
function IconField({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const Preview = resolveIcon(value);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
        Icon
      </label>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
          <Preview size={18} />
        </div>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. Palette, MapPin, Megaphone"
          className="flex-1 rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#373461]"
        />
      </div>
      <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
        Any{" "}
        <a href="https://lucide.dev/icons" target="_blank" rel="noopener noreferrer" className="underline">
          lucide-react
        </a>{" "}
        icon name. Leave blank to use a generic icon.
      </p>
      {error && <p className="mt-1 text-[12px] text-[#B3401F]">{error}</p>}
    </div>
  );
}

export default function Index({ services, serviceTypes, filters, analytics }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [search, setSearch] = useState(filters.search ?? "");

  const createForm = useForm({
    service_type_id: serviceTypes[0]?.id ?? "",
    name: "",
    icon: "",
    description: "",
    price: "",
  });

  const editForm = useForm({
    name: "",
    icon: "",
    description: "",
    price: "",
    is_active: true,
  });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.services.store"), {
      onSuccess: () => {
        createForm.reset();
        setCreating(false);
      },
    });
  }

  function openEdit(service: Service) {
    setEditing(service);
    editForm.setData({
      name: service.name,
      icon: service.icon || "",
      description: service.description || "",
      price: service.price == null ? "" : String(service.price),
      is_active: service.is_active,
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: nothing being edited

    editForm.patch(route("admin.services.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(service: Service) {
    if (confirm(`Archive ${service.name}? Packages that include it keep the reference.`)) {
      router.delete(route("admin.services.destroy", service.id), { preserveScroll: true });
    }
  }

  function applyFilters(next: Partial<{ search: string; service_type_id: string }>) {
    router.get(
      route("admin.services.index"),
      { search, service_type_id: filters.service_type_id ?? "", ...next },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  return (
    <>
      <Head title="Services" />

      {/* Analytics */}
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <AnalyticsCard label="Total services" value={analytics.total} />
        <AnalyticsCard label="Active" value={analytics.active} accent="#373461" />
        <AnalyticsCard
          label="Average price"
          value={`₦${analytics.average_price.toLocaleString()}`}
        />
        <AnalyticsCard
          label="Most used"
          value={analytics.most_used ? analytics.most_used.name : "—"}
          sub={analytics.most_used ? `in ${analytics.most_used.packages_count} package${analytics.most_used.packages_count === 1 ? "" : "s"}` : undefined}
        />
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters({ search })}
            placeholder="Search services…"
            className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
          />
          <select
            value={filters.service_type_id ?? ""}
            onChange={(e) => applyFilters({ service_type_id: e.target.value })}
            className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
          >
            <option value="">All types</option>
            {serviceTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <ExportControls
            data={services.data}
            columns={EXPORT_COLUMNS}
            filename="services"
            title="Services"
          />
          <button
            onClick={() => setCreating(true)}
            className="rounded-xl bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white"
          >
            Add service
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3"></th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Name &amp; Type</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {services.data.map((s) => {
              const Icon = resolveIcon(s.icon);
              return (
                <tr key={s.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#373461]/8 text-[#373461]">
                      <Icon size={16} />
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium">{s.reference}</td>
                  <td className="px-4 py-3">
                    <p>{s.name}</p>
                    <p className="text-[#0A1F1C]/50">{s.service_type?.name ?? "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    {s.price == null ? (
                      <span className="text-[#0A1F1C]/40">Quote per job</span>
                    ) : (
                      `₦${Number(s.price).toLocaleString()}`
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        s.is_active ? "bg-[#EAE9F4] text-[#373461]" : "bg-[#F1F1EF] text-[#0A1F1C]/40"
                      }`}
                    >
                      {s.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3">
                      <button
                        onClick={() => openEdit(s)}
                        title="Edit service"
                        aria-label="Edit service"
                        className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => destroy(s)}
                        title="Archive service"
                        aria-label="Archive service"
                        className="text-[#B3401F] hover:text-[#8f3118]"
                      >
                        <Archive size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination paginator={services} />

      {creating && (
        <Modal title="Add service" onClose={() => setCreating(false)}>
          <form onSubmit={submitCreate} className="space-y-4">
            <FloatingSelect
              id="create-service-type"
              label="Service type"
              value={createForm.data.service_type_id}
              onChange={(e) => createForm.setData("service_type_id", e.target.value)}
              error={createForm.errors.service_type_id}
            >
              {serviceTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </FloatingSelect>
            <FloatingInput
              id="create-service-name"
              label="Name"
              value={createForm.data.name}
              onChange={(e) => createForm.setData("name", e.target.value)}
              error={createForm.errors.name}
            />
            <IconField
              id="create-service-icon"
              value={createForm.data.icon}
              onChange={(v) => createForm.setData("icon", v)}
              error={createForm.errors.icon}
            />
            <FloatingTextarea
              id="create-service-description"
              label="Description"
              rows={3}
              value={createForm.data.description}
              onChange={(e) => createForm.setData("description", e.target.value)}
              error={createForm.errors.description}
            />
            <div>
              <FloatingInput
                id="create-service-price"
                label="Price (optional)"
                type="number"
                step="0.01"
                value={createForm.data.price}
                onChange={(e) => createForm.setData("price", e.target.value)}
                error={createForm.errors.price}
              />
              <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
                Leave blank if this service can only be priced after an assessment — clients and guests will see
                "Quote per job" and be told the price is confirmed once the work is scoped.
              </p>
            </div>
            <button
              disabled={createForm.processing}
              className="w-full rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50"
            >
              {createForm.processing ? "Saving…" : "Save service"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-4">
            <FloatingInput
              id="edit-service-name"
              label="Name"
              value={editForm.data.name}
              onChange={(e) => editForm.setData("name", e.target.value)}
              error={editForm.errors.name}
            />
            <IconField
              id="edit-service-icon"
              value={editForm.data.icon}
              onChange={(v) => editForm.setData("icon", v)}
              error={editForm.errors.icon}
            />
            <FloatingTextarea
              id="edit-service-description"
              label="Description"
              rows={3}
              value={editForm.data.description}
              onChange={(e) => editForm.setData("description", e.target.value)}
              error={editForm.errors.description}
            />
            <div>
              <FloatingInput
                id="edit-service-price"
                label="Price (optional)"
                type="number"
                step="0.01"
                value={editForm.data.price}
                onChange={(e) => editForm.setData("price", e.target.value)}
                error={editForm.errors.price}
              />
              <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
                Leave blank if this service can only be priced after an assessment — clients and guests will see
                "Quote per job" instead of a figure.
              </p>
            </div>
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={editForm.data.is_active}
                onChange={(e) => editForm.setData("is_active", e.target.checked)}
              />
              Active (visible for new packages)
            </label>
            <button
              disabled={editForm.processing}
              className="w-full rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50"
            >
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

function AnalyticsCard({
  label,
  value,
  sub,
  accent = "#0A1F1C",
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</p>
      <p className="mt-1 truncate text-[20px] font-semibold" style={{ color: accent }}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[11.5px] text-[#0A1F1C]/40">{sub}</p>}
    </div>
  );
}