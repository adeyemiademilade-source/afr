import { Head, Link, router, useForm } from "@inertiajs/react";
import { FormEvent, useMemo, useState } from "react";
import { Star, Eye, Pencil, Archive } from "lucide-react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";

import { route } from "ziggy-js";

const CYCLES = ["one_time", "monthly", "quarterly", "annual"];

interface Package {
  id: number;
  reference: string;
  service_type: string;
  name: string;
  tagline: string | null;
  description: string | null;
  photo_url: string | null;
  price: number;
  billing_cycle: string;
  turnaround_estimate: string | null;
  is_active: boolean;
  is_featured: boolean;
  sort_order: number;
  computed_services_total: number;
  savings_amount: number;
  savings_percent: number;
  services?: { id: number; name: string }[];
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
  total_savings_offered: number;
  best_value: { name: string; reference: string; savings_percent: number } | null;
}

interface ServiceTypeOption {
  value: string;
  label: string;
}

interface IndexProps {
  packages: Paginated<Package>;
  filters: { search?: string; service_type?: string; billing_cycle?: string };
  serviceTypes: ServiceTypeOption[];
  billingCycles: string[];
  analytics: Analytics;
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Reference", key: "reference" },
  { label: "Service", key: "service_type" },
  { label: "Name", key: "name" },
  { label: "Featured", key: "is_featured", format: (row: Package) => (row.is_featured ? "Yes" : "No") },
  { label: "Services total", key: "computed_services_total", format: (row: Package) => `₦${Number(row.computed_services_total).toLocaleString()}` },
  { label: "Price", key: "price", format: (row: Package) => `₦${Number(row.price).toLocaleString()}` },
  { label: "Savings", key: "savings_amount", format: (row: Package) => `₦${Number(row.savings_amount).toLocaleString()} (${row.savings_percent}%)` },
  { label: "Cycle", key: "billing_cycle" },
  { label: "Turnaround", key: "turnaround_estimate", format: (row: Package) => row.turnaround_estimate ?? "—" },
  { label: "Status", key: "is_active", format: (row: Package) => (row.is_active ? "Active" : "Inactive") },
];

export default function Index({ packages, filters, serviceTypes, billingCycles, analytics }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Package | null>(null);
  const [search, setSearch] = useState(filters.search ?? "");

  const createForm = useForm({
    service_type: serviceTypes[0]?.value ?? "",
    name: "",
    tagline: "",
    description: "",
    photo_url: "",
    price: "",
    billing_cycle: "one_time",
    turnaround_estimate: "",
    is_featured: false,
  });

  const editForm = useForm({
    name: "",
    tagline: "",
    description: "",
    photo_url: "",
    price: "",
    billing_cycle: "one_time",
    turnaround_estimate: "",
    is_active: true,
    is_featured: false,
    sort_order: 0,
  });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.packages.store"), { onSuccess: () => { createForm.reset(); setCreating(false); } });
  }

  function openEdit(pkg: Package) {
    setEditing(pkg);
    editForm.setData({
      name: pkg.name,
      tagline: pkg.tagline || "",
      description: pkg.description || "",
      photo_url: pkg.photo_url || "",
      price: String(pkg.price),
      billing_cycle: pkg.billing_cycle,
      turnaround_estimate: pkg.turnaround_estimate || "",
      is_active: pkg.is_active,
      is_featured: pkg.is_featured,
      sort_order: pkg.sort_order,
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: If there is no active package being edited, do nothing

    editForm.patch(route("admin.packages.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(pkg: Package) {
    if (confirm(`Archive ${pkg.name}? Historical orders keep referencing it.`)) {
      router.delete(route("admin.packages.destroy", pkg.id), { preserveScroll: true });
    }
  }

  function applyFilters(next: Partial<{ search: string; service_type: string; billing_cycle: string }>) {
    router.get(
      route("admin.packages.index"),
      {
        search,
        service_type: filters.service_type ?? "",
        billing_cycle: filters.billing_cycle ?? "",
        ...next,
      },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  const serviceTypeLabel = useMemo(
    () => Object.fromEntries(serviceTypes.map((t) => [t.value, t.label])),
    [serviceTypes]
  );

  return (
    <>
        <Head title="Packages" />

        {/* Analytics */}
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <AnalyticsCard label="Total packages" value={analytics.total} />
          <AnalyticsCard label="Active" value={analytics.active} accent="#0B6E4F" />
          <AnalyticsCard label="Average price" value={`₦${analytics.average_price.toLocaleString()}`} />
          <AnalyticsCard
            label="Savings offered"
            value={`₦${analytics.total_savings_offered.toLocaleString()}`}
            sub="across all bundles"
            accent="#0B6E4F"
          />
          <AnalyticsCard
            label="Best value"
            value={analytics.best_value ? analytics.best_value.name : "—"}
            sub={analytics.best_value ? `${analytics.best_value.savings_percent}% off` : undefined}
            accent="#C9A227"
          />
        </div>

        {/* Toolbar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters({ search })}
              placeholder="Search packages…"
              className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
            />
            <select
              value={filters.service_type ?? ""}
              onChange={(e) => applyFilters({ service_type: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
            >
              <option value="">All types</option>
              {serviceTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select
              value={filters.billing_cycle ?? ""}
              onChange={(e) => applyFilters({ billing_cycle: e.target.value })}
              className="rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px]"
            >
              <option value="">All cycles</option>
              {billingCycles.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <ExportControls data={packages.data} columns={EXPORT_COLUMNS} filename="packages" title="Packages" />
            <button onClick={() => setCreating(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
              Add package
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference &amp; Service</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Cycle &amp; Turnaround</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {packages.data.map((p) => (
                <tr key={p.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.reference}</p>
                      <p className="text-[#0A1F1C]/50">{serviceTypeLabel[p.service_type] ?? p.service_type}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={route("admin.packages.show", p.id)} className="flex items-center gap-1.5 hover:underline">
                        {p.name}
                        {p.is_featured && (
                          <span title="Featured">
                            <Star size={12} className="fill-[#C9A227] text-[#C9A227]" />
                          </span>
                        )}
                      </Link>
                      {p.tagline && <p className="text-[11.5px] italic text-[#0A1F1C]/40">{p.tagline}</p>}
                    </td>
                    <td className="px-4 py-3">
                    <div className="flex items-baseline gap-2">
                        {p.savings_amount > 0 && (
                        <span className="text-[#0A1F1C]/30 line-through">
                            ₦{Number(p.computed_services_total).toLocaleString()}
                        </span>
                        )}
                        <span className="font-semibold">₦{Number(p.price).toLocaleString()}</span>
                    </div>
                    {p.savings_amount > 0 && (
                        <span className="text-[11px] font-semibold text-[#0B6E4F]">
                        Save ₦{Number(p.savings_amount).toLocaleString()} ({p.savings_percent}%)
                        </span>
                    )}
                    </td>
                    <td className="px-4 py-3 text-[#0A1F1C]/50">
                      <p>{p.billing_cycle}</p>
                      {p.turnaround_estimate && <p className="text-[11.5px]">{p.turnaround_estimate}</p>}
                    </td>
                    <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${p.is_active ? "bg-[#EAF4EF] text-[#0B6E4F]" : "bg-[#F1F1EF] text-[#0A1F1C]/40"}`}>
                        {p.is_active ? "Active" : "Inactive"}
                    </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3">
                        <Link
                          href={route("admin.packages.show", p.id)}
                          title="View package details"
                          aria-label="View package details"
                          className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
                        >
                          <Eye size={16} />
                        </Link>
                        <button
                          onClick={() => openEdit(p)}
                          title="Edit package"
                          aria-label="Edit package"
                          className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => destroy(p)}
                          title="Archive package"
                          aria-label="Archive package"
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

        <Pagination paginator={packages} />

        {creating && (
            <Modal title="Add package" onClose={() => setCreating(false)}>
            <form onSubmit={submitCreate} className="space-y-4">
                <FloatingSelect
                  id="create-package-service-type"
                  label="Service type"
                  value={createForm.data.service_type}
                  onChange={(e) => createForm.setData("service_type", e.target.value)}
                  error={createForm.errors.service_type}
                >
                {serviceTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </FloatingSelect>
                <FloatingInput
                  id="create-package-name"
                  label="Name"
                  value={createForm.data.name}
                  onChange={(e) => createForm.setData("name", e.target.value)}
                  error={createForm.errors.name}
                />
                <FloatingInput
                  id="create-package-tagline"
                  label="Tagline (optional)"
                  value={createForm.data.tagline}
                  onChange={(e) => createForm.setData("tagline", e.target.value)}
                  error={createForm.errors.tagline}
                />
                <FloatingTextarea
                  id="create-package-description"
                  label="Description"
                  rows={2}
                  value={createForm.data.description}
                  onChange={(e) => createForm.setData("description", e.target.value)}
                  error={createForm.errors.description}
                />
                <FloatingInput
                  id="create-package-photo-url"
                  label="Photo URL (optional)"
                  value={createForm.data.photo_url}
                  onChange={(e) => createForm.setData("photo_url", e.target.value)}
                  error={createForm.errors.photo_url}
                />
                <FloatingInput
                  id="create-package-price"
                  label="Price"
                  type="number"
                  value={createForm.data.price}
                  onChange={(e) => createForm.setData("price", e.target.value)}
                  error={createForm.errors.price}
                />
                <FloatingSelect
                  id="create-package-billing-cycle"
                  label="Billing cycle"
                  value={createForm.data.billing_cycle}
                  onChange={(e) => createForm.setData("billing_cycle", e.target.value)}
                  error={createForm.errors.billing_cycle}
                >
                {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                </FloatingSelect>
                <FloatingInput
                  id="create-package-turnaround"
                  label="Turnaround estimate (optional)"
                  placeholder="e.g. 5–7 working days"
                  value={createForm.data.turnaround_estimate}
                  onChange={(e) => createForm.setData("turnaround_estimate", e.target.value)}
                  error={createForm.errors.turnaround_estimate}
                />
                <label className="flex items-center gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    checked={createForm.data.is_featured}
                    onChange={(e) => createForm.setData("is_featured", e.target.checked)}
                  />
                  Featured ("Most popular" badge on the public packages page)
                </label>
                <button disabled={createForm.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
                {createForm.processing ? "Saving…" : "Save package"}
                </button>
            </form>
            </Modal>
        )}

        {editing && (
            <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
            <form onSubmit={submitEdit} className="space-y-4">
                <FloatingInput
                  id="edit-package-name"
                  label="Name"
                  value={editForm.data.name}
                  onChange={(e) => editForm.setData("name", e.target.value)}
                  error={editForm.errors.name}
                />
                <FloatingInput
                  id="edit-package-tagline"
                  label="Tagline (optional)"
                  value={editForm.data.tagline}
                  onChange={(e) => editForm.setData("tagline", e.target.value)}
                  error={editForm.errors.tagline}
                />
                <FloatingTextarea
                  id="edit-package-description"
                  label="Description"
                  rows={2}
                  value={editForm.data.description}
                  onChange={(e) => editForm.setData("description", e.target.value)}
                  error={editForm.errors.description}
                />
                <FloatingInput
                  id="edit-package-photo-url"
                  label="Photo URL (optional)"
                  value={editForm.data.photo_url}
                  onChange={(e) => editForm.setData("photo_url", e.target.value)}
                  error={editForm.errors.photo_url}
                />
                <FloatingInput
                  id="edit-package-price"
                  label="Price"
                  type="number"
                  value={editForm.data.price}
                  onChange={(e) => editForm.setData("price", e.target.value)}
                  error={editForm.errors.price}
                />
                <FloatingSelect
                  id="edit-package-billing-cycle"
                  label="Billing cycle"
                  value={editForm.data.billing_cycle}
                  onChange={(e) => editForm.setData("billing_cycle", e.target.value)}
                  error={editForm.errors.billing_cycle}
                >
                {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                </FloatingSelect>
                <FloatingInput
                  id="edit-package-turnaround"
                  label="Turnaround estimate (optional)"
                  placeholder="e.g. 5–7 working days"
                  value={editForm.data.turnaround_estimate}
                  onChange={(e) => editForm.setData("turnaround_estimate", e.target.value)}
                  error={editForm.errors.turnaround_estimate}
                />
                <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={editForm.data.is_active} onChange={(e) => editForm.setData("is_active", e.target.checked)} />
                Active (visible for new orders)
                </label>
                <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={editForm.data.is_featured} onChange={(e) => editForm.setData("is_featured", e.target.checked)} />
                Featured ("Most popular" badge on the public packages page)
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

function AnalyticsCard({ label, value, sub, accent = "#0A1F1C" }: { label: string; value: string | number; sub?: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</p>
      <p className="mt-1 truncate text-[20px] font-semibold" style={{ color: accent }}>{value}</p>
      {sub && <p className="mt-0.5 text-[11.5px] text-[#0A1F1C]/40">{sub}</p>}
    </div>
  );
}