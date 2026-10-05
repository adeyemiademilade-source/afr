import { Head, Link, router, useForm } from "@inertiajs/react";
import { FormEvent, useMemo, useState } from "react";
import { Star } from "lucide-react";
import Modal from "@/components/admin/modal";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import { FloatingInput, FloatingSelect } from "@/components/admin/floating-field";

import { route } from "ziggy-js";

interface ServicePivot {
  price_override: number | null;
  quantity: number;
}

interface Service {
  id: number;
  reference: string;
  name: string;
  description: string | null;
  price: number;
  service_type?: { id: number; name: string } | null;
  pivot: ServicePivot;
}

interface AvailableService {
  id: number;
  name: string;
  price: number;
  service_type_id: number | null;
  service_type?: { id: number; name: string } | null;
}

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
  computed_services_total: number;
  savings_amount: number;
  savings_percent: number;
  services: Service[];
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Reference", key: "reference" },
  { label: "Name", key: "name" },
  { label: "Unit price", key: "price", format: (row: Service) => `₦${Number(row.pivot.price_override ?? row.price).toLocaleString()}` },
  { label: "Qty", key: "quantity", format: (row: Service) => String(row.pivot.quantity) },
  {
    label: "Subtotal",
    key: "subtotal",
    format: (row: Service) => `₦${(Number(row.pivot.price_override ?? row.price) * row.pivot.quantity).toLocaleString()}`,
  },
];

export default function Show({ package: pkg, availableServices }: { package: Package; availableServices: AvailableService[] }) {
  const [addingService, setAddingService] = useState(false);

  const attachedIds = useMemo(() => new Set(pkg.services.map((s) => s.id)), [pkg.services]);
  const selectableServices = useMemo(
    () => availableServices.filter((s) => !attachedIds.has(s.id)),
    [availableServices, attachedIds]
  );

  const addForm = useForm({
    service_id: "",
    quantity: "1",
    price_override: "",
  });

  function submitAddService(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    router.post(
      route("admin.packages.services.attach", pkg.id),
      {
        service_id: addForm.data.service_id,
        quantity: addForm.data.quantity || 1,
        price_override: addForm.data.price_override || null,
      },
      {
        preserveScroll: true,
        onSuccess: () => {
          addForm.reset();
          setAddingService(false);
        },
      }
    );
  }

  function removeService(service: Service) {
    if (confirm(`Remove ${service.name} from this package?`)) {
      router.delete(route("admin.packages.services.detach", [pkg.id, service.id]), {
        preserveScroll: true,
      });
    }
  }

  return (
    <>
      <Head title={pkg.name} />

      <div className="mb-4">
        <Link href={route("admin.packages.index")} className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]/70">
          ← Back to packages
        </Link>
      </div>

      {/* Header */}
      <div className="mb-6 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex gap-4">
            {pkg.photo_url && (
              <img src={pkg.photo_url} alt={pkg.name} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
            )}
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{pkg.reference} · {pkg.service_type}</p>
              <div className="mt-1 flex items-center gap-2">
                <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{pkg.name}</h1>
                {pkg.is_featured && (
                  <span className="flex items-center gap-1 rounded-full bg-[#C9A227]/15 px-2.5 py-1 text-[11px] font-semibold text-[#C9A227]">
                    <Star size={11} className="fill-current" /> Featured
                  </span>
                )}
              </div>
              {pkg.tagline && <p className="mt-0.5 text-[13px] italic text-[#0A1F1C]/45">{pkg.tagline}</p>}
              {pkg.description && <p className="mt-2 max-w-2xl text-[13.5px] text-[#0A1F1C]/60">{pkg.description}</p>}
              {pkg.turnaround_estimate && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#0A1F1C]/4 px-2.5 py-1 text-[12px] font-medium text-[#0A1F1C]/55">
                  Est. turnaround: {pkg.turnaround_estimate}
                </p>
              )}
            </div>
          </div>

          <div className="text-right">
            <span
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold md:px-2.5 md:py-1 md:text-[11px] ${
                pkg.is_active ? "bg-[#EAE9F4] text-[#373461]" : "bg-[#F1F1EF] text-[#0A1F1C]/40"
              }`}
            >
              {pkg.is_active ? "Active" : "Inactive"}
            </span>

            <div className="mt-3 flex items-baseline justify-end gap-2">
              {pkg.savings_amount > 0 && (
                <span className="text-[15px] text-[#0A1F1C]/30 line-through">
                  ₦{Number(pkg.computed_services_total).toLocaleString()}
                </span>
              )}
              <span className="text-xl font-semibold text-[#0A1F1C] md:text-[24px]">₦{Number(pkg.price).toLocaleString()}</span>
            </div>
            <p className="text-[12px] text-[#0A1F1C]/40">{pkg.billing_cycle.replace("_", " ")}</p>
            {pkg.savings_amount > 0 && (
              <p className="mt-1 text-[12.5px] font-semibold text-[#373461]">
                Save ₦{Number(pkg.savings_amount).toLocaleString()} ({pkg.savings_percent}%)
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Included services */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-[#0A1F1C]">
          Included services <span className="text-[#0A1F1C]/40">({pkg.services.length})</span>
        </h2>
        <div className="flex items-center gap-2">
          <ExportControls
            data={pkg.services}
            columns={EXPORT_COLUMNS}
            filename={`${pkg.reference.toLowerCase()}-services`}
            title={`${pkg.name} — Included Services`}
          />
          <button
            onClick={() => setAddingService(true)}
            className="rounded-lg bg-[#373461] px-3 py-2 text-[12.5px] font-semibold text-white"
          >
            Add service
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Unit price</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Subtotal</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {pkg.services.map((s) => {
              const unitPrice = s.pivot.price_override ?? s.price;
              const subtotal = unitPrice * s.pivot.quantity;

              return (
                <tr key={s.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                  <td data-cell="title" className="px-4 py-3">
                    <p className="font-medium">{s.name}</p>
                    {s.description && <p data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{s.description}</p>}
                  </td>
                  <td data-cell="meta" data-label="Reference" className="px-4 py-3 font-medium">{s.reference}</td>
                  <td data-cell="meta" data-label="Type" className="px-4 py-3 text-[#0A1F1C]/50">{s.service_type?.name ?? "—"}</td>
                  <td data-cell="meta" data-label="Unit price" className="px-4 py-3">
                    ₦{Number(unitPrice).toLocaleString()}
                    {s.pivot.price_override !== null && (
                      <span className="ml-1 text-[10.5px] font-semibold text-[#C9A227]">override</span>
                    )}
                  </td>
                  <td data-cell="meta" data-label="Qty" className="px-4 py-3">{s.pivot.quantity}</td>
                  <td data-cell="meta" data-label="Subtotal" className="px-4 py-3 font-medium">₦{Number(subtotal).toLocaleString()}</td>
                  <td data-cell="actions" className="px-4 py-3 text-right">
                    <RowActions
                      label={`Actions for ${s.name}`}
                      actions={[{ label: "Remove", tone: "danger", onClick: () => removeService(s) }]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ResponsiveTable>

        {/* Totals sit outside the table so they stay a simple two-row summary on phones too. */}
        <div className="space-y-1 border-t border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] px-4 py-3 text-[13px] md:text-[13.5px]">
          <div className="flex items-center justify-between gap-3 font-semibold">
            <span>Services total</span>
            <span>₦{Number(pkg.computed_services_total).toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between gap-3 font-semibold text-[#373461]">
            <span>Bundle price</span>
            <span>₦{Number(pkg.price).toLocaleString()}</span>
          </div>
        </div>
      </div>

      {addingService && (
        <Modal title="Add service to package" onClose={() => setAddingService(false)}>
          {selectableServices.length === 0 ? (
            <p className="text-[13.5px] text-[#0A1F1C]/50">Every active service is already included in this package.</p>
          ) : (
            <form onSubmit={submitAddService} className="space-y-4">
              <FloatingSelect
                id="add-service-select"
                label="Service"
                value={addForm.data.service_id}
                onChange={(e) => addForm.setData("service_id", e.target.value)}
                error={addForm.errors.service_id}
              >
                <option value="" disabled>Choose a service…</option>
                {selectableServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — ₦{Number(s.price).toLocaleString()}
                    {s.service_type ? ` (${s.service_type.name})` : ""}
                  </option>
                ))}
              </FloatingSelect>
              <FloatingInput
                id="add-service-quantity"
                label="Quantity"
                type="number"
                min="1"
                value={addForm.data.quantity}
                onChange={(e) => addForm.setData("quantity", e.target.value)}
                error={addForm.errors.quantity}
              />
              <FloatingInput
                id="add-service-price-override"
                label="Price override (optional)"
                type="number"
                step="0.01"
                value={addForm.data.price_override}
                onChange={(e) => addForm.setData("price_override", e.target.value)}
                error={addForm.errors.price_override}
              />
              <button
                disabled={addForm.processing || !addForm.data.service_id}
                className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50"
              >
                {addForm.processing ? "Adding…" : "Add to package"}
              </button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Packages", href: "/admin/packages" },
    { title: "Package details", href: "#" },
  ],
};
