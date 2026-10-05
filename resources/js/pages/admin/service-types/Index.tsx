import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { FormEvent, useMemo, useState } from "react";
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
  intake_schema: { questions?: unknown[]; required_documents?: unknown[] } | null;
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

const INTAKE_SCHEMA_PLACEHOLDER = `{
  "questions": [
    { "key": "logo_type", "label": "What kind of logo?", "type": "select", "options": ["Wordmark", "Icon + text", "Icon only"] },
    { "key": "color_scheme", "label": "Preferred color scheme", "type": "text" }
  ],
  "required_documents": [
    { "type": "brand_guidelines", "label": "Existing brand guidelines (if any)", "required": false }
  ]
}`;

/**
 * Local-only parse check so the admin sees a malformed-JSON warning
 * before submitting, not just after a round trip. The server is still
 * the source of truth (ServiceTypeController::validJsonRule) — this is
 * purely a faster feedback loop, not a replacement for it.
 */
function jsonError(raw: string): string | null {
  if (raw.trim() === "") return null;
  try {
    JSON.parse(raw);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Invalid JSON";
  }
}

function IntakeSchemaField({
  id,
  value,
  onChange,
  serverError,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  serverError?: string;
}) {
  const localError = useMemo(() => jsonError(value), [value]);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
        Intake schema (JSON)
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={INTAKE_SCHEMA_PLACEHOLDER}
        rows={10}
        spellCheck={false}
        className={`w-full rounded-lg border px-3 py-2 font-mono text-[12.5px] leading-relaxed outline-none focus:border-[#373461] ${
          localError || serverError ? "border-[#B3401F]" : "border-[#0A1F1C]/12"
        }`}
      />
      <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
        Drives the client intake wizard's questions and required-document steps for services under this type. Leave
        blank for no dynamic form.
      </p>
      {(localError || serverError) && (
        <p className="mt-1 text-[12px] text-[#B3401F]">{serverError ?? `Invalid JSON — ${localError}`}</p>
      )}
    </div>
  );
}

export default function Index({ serviceTypes, filters }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ServiceType | null>(null);
  const [search, setSearch] = useState(filters.search ?? "");

  const createForm = useForm({ name: "", description: "", intake_schema: "" });
  const editForm = useForm({ name: "", description: "", is_active: true, intake_schema: "" });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (jsonError(createForm.data.intake_schema)) return;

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
      intake_schema: type.intake_schema ? JSON.stringify(type.intake_schema, null, 2) : "",
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    if (jsonError(editForm.data.intake_schema)) return;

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

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Service Types</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Categories of service used to organize the services catalog.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applySearch()}
          placeholder="Search service types…"
          className="rounded-lg border border-[#0A1F1C]/12 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13px]"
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
            className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
          >
            Add service type
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Name &amp; Slug</th>
              <th className="px-4 py-3">Services</th>
              <th className="px-4 py-3">Intake form</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {serviceTypes.data.map((t) => (
              <tr key={t.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3">
                  <p className="font-medium">{t.name}</p>
                  <p data-rt-sub className="text-[#0A1F1C]/50">{t.slug}</p>
                </td>
                <td data-cell="meta" data-label="Services" className="px-4 py-3 text-[#0A1F1C]/50">{t.services_count}</td>
                <td data-cell="meta" data-label="Intake form" className="px-4 py-3">
                  {t.intake_schema?.questions?.length ? (
                    <span className="rounded-full bg-[#EAE9F4] px-2.5 py-1 text-[11px] font-semibold text-[#373461]">
                      {t.intake_schema.questions.length} question{t.intake_schema.questions.length === 1 ? "" : "s"}
                    </span>
                  ) : (
                    <span className="text-[#0A1F1C]/30">Not set</span>
                  )}
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      t.is_active ? "bg-[#EAE9F4] text-[#373461]" : "bg-[#F1F1EF] text-[#0A1F1C]/40"
                    }`}
                  >
                    {t.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${t.name}`}
                    actions={[
                      { label: "Edit service type", icon: <Pencil size={16} />, onClick: () => openEdit(t) },
                      { label: "Archive service type", icon: <Archive size={16} />, tone: "danger", onClick: () => destroy(t) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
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
            <IntakeSchemaField
              id="create-type-intake-schema"
              value={createForm.data.intake_schema}
              onChange={(v) => createForm.setData("intake_schema", v)}
              serverError={createForm.errors.intake_schema}
            />
            <button
              disabled={createForm.processing}
              className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50"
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
            <IntakeSchemaField
              id="edit-type-intake-schema"
              value={editForm.data.intake_schema}
              onChange={(v) => editForm.setData("intake_schema", v)}
              serverError={editForm.errors.intake_schema}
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
              className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50"
            >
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
    { title: "Service types", href: "/admin/service-types" },
  ],
};
