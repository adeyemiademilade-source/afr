import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { FormEvent, useMemo, useState } from "react";
import { Pencil, Archive, Layers, ListTree } from "lucide-react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";

import { route } from "ziggy-js";

interface ServiceType {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  services_count: number;
  service_phase_id: number | null;
  service_phase?: { id: number; name: string; accent: string | null } | null;
  intake_schema: { questions?: unknown[]; required_documents?: unknown[] } | null;
}

interface ServicePhase {
  id: number;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  accent: string | null;
  is_active: boolean;
  sort_order: number;
  service_types_count: number;
  service_groups_count: number;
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
  servicePhases: ServicePhase[];
  serviceGroups: ServiceGroup[];
  filters: { search?: string };
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Name", key: "name" },
  { label: "Slug", key: "slug" },
  { label: "Primary category", key: "service_phase", format: (row: ServiceType) => row.service_phase?.name ?? "—" },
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

const NEW_CATEGORY = "__new__";

/**
 * "Primary category" picker — the START / OPERATE / GROW column the type is
 * listed under in the header Services dropdown. Choosing "+ New category…"
 * reveals a name box; the server creates the category with the type.
 */
function PhaseField({
  id,
  phases,
  value,
  newName,
  onChange,
  onNewName,
  error,
}: {
  id: string;
  phases: ServicePhase[];
  value: string;
  newName: string;
  onChange: (value: string) => void;
  onNewName: (value: string) => void;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <FloatingSelect
        id={id}
        label="Primary category (header Services menu)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
      >
        <option value="">None — don&apos;t show in the header menu</option>
        {phases.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.tagline ? ` — ${p.tagline}` : ""}
            {p.is_active ? "" : " (inactive)"}
          </option>
        ))}
        <option value={NEW_CATEGORY}>+ Create new category…</option>
      </FloatingSelect>
      {value === NEW_CATEGORY && (
        <FloatingInput
          id={`${id}-new`}
          label="New category name"
          value={newName}
          onChange={(e) => onNewName(e.target.value)}
        />
      )}
      <p className="text-[12px] text-[#0A1F1C]/40">
        The service type, with its services, appears under this column of the Services dropdown in the site header.
      </p>
    </div>
  );
}

interface ServiceGroup {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  service_phase_id: number;
  services_count: number;
  active_services_count: number;
}

const BLANK_GROUP = { name: "", service_phase_id: "", is_active: true, sort_order: "" };

/**
 * The headings inside each column of the header Services menu. These are
 * service groups (not service types), so they never appeared in the table on
 * this page — listed here so everything the menu shows can be found and
 * managed from the admin.
 */
function GroupsModal({ groups, phases, onClose }: { groups: ServiceGroup[]; phases: ServicePhase[]; onClose: () => void }) {
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const form = useForm<Record<string, string | boolean>>({ ...BLANK_GROUP });
  const errors = form.errors as Record<string, string>;

  function startNew(phaseId?: number) {
    form.clearErrors();
    form.setData({ ...BLANK_GROUP, service_phase_id: phaseId ? String(phaseId) : "" });
    setEditingId("new");
  }

  function startEdit(g: ServiceGroup) {
    form.clearErrors();
    form.setData({
      name: g.name,
      service_phase_id: String(g.service_phase_id),
      is_active: g.is_active,
      sort_order: String(g.sort_order ?? ""),
    });
    setEditingId(g.id);
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const options = { preserveScroll: true, onSuccess: () => setEditingId(null) };

    if (editingId === "new") {
      form.post(route("admin.service-groups.store"), options);
    } else if (editingId !== null) {
      form.patch(route("admin.service-groups.update", editingId), options);
    }
  }

  function remove(g: ServiceGroup) {
    if (confirm(`Delete the "${g.name}" group?`)) {
      router.delete(route("admin.service-groups.destroy", g.id), { preserveScroll: true });
    }
  }

  const sections = phases
    .map((p) => ({ phase: p, groups: groups.filter((g) => g.service_phase_id === p.id) }))
    .filter((s) => s.groups.length > 0 || s.phase.is_active);

  return (
    <Modal title="Dropdown groups" onClose={onClose}>
      <p className="mb-3 text-[12.5px] text-[#0A1F1C]/50">
        These are the headings inside each column of the header Services dropdown (e.g. Company Formation under START). Put a
        service into one from Admin &gt; Services. A group only shows on the site while it is active, its category is active and
        it has at least one active service.
      </p>

      {errors.group && <p className="mb-3 rounded-lg bg-[#B3401F]/8 px-3 py-2 text-[12.5px] text-[#B3401F]">{errors.group}</p>}

      {editingId === null ? (
        <div className="space-y-4">
          {sections.map(({ phase, groups: list }) => (
            <div key={phase.id}>
              <div className="mb-1.5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-[#0A1F1C]/55">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: phase.accent ?? "#373461" }} />
                {phase.name}
                {!phase.is_active && <span className="text-[11px] normal-case text-[#B3401F]">inactive — its groups are hidden</span>}
              </div>
              <ul className="divide-y divide-[#0A1F1C]/6 rounded-xl border border-[#0A1F1C]/8">
                {list.map((g) => {
                  const hidden = !g.is_active || !phase.is_active || g.active_services_count === 0;
                  return (
                    <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium">
                          {g.name}
                          {!g.is_active && <span className="ml-2 text-[11px] text-[#0A1F1C]/40">inactive</span>}
                        </span>
                        <span className="block text-[11.5px] text-[#0A1F1C]/45">
                          {g.services_count} service{g.services_count === 1 ? "" : "s"} · {g.active_services_count} active
                          {hidden && <span className="ml-2 text-[#8A6D1D]">not shown on the site</span>}
                        </span>
                      </span>
                      <span className="flex shrink-0 gap-3 text-[12.5px] font-semibold">
                        <button type="button" onClick={() => startEdit(g)} className="text-[#373461]">
                          Edit
                        </button>
                        <button type="button" onClick={() => remove(g)} className="text-[#B3401F]">
                          Delete
                        </button>
                      </span>
                    </li>
                  );
                })}
                {list.length === 0 && <li className="px-3 py-3 text-center text-[12.5px] text-[#0A1F1C]/40">No groups under this category yet.</li>}
              </ul>
              <button type="button" onClick={() => startNew(phase.id)} className="mt-1.5 text-[12.5px] font-semibold text-[#373461]">
                + Add a group to {phase.name}
              </button>
            </div>
          ))}
          {sections.length === 0 && <p className="py-4 text-center text-[13px] text-[#0A1F1C]/40">No groups yet.</p>}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FloatingInput
            id="group-name"
            label="Group name (e.g. Company Formation)"
            value={form.data.name as string}
            onChange={(e) => form.setData("name", e.target.value)}
            error={errors.name}
          />
          <FloatingSelect
            id="group-phase"
            label="Primary category (column of the menu)"
            value={form.data.service_phase_id as string}
            onChange={(e) => form.setData("service_phase_id", e.target.value)}
            error={errors.service_phase_id}
          >
            <option value="">Select a category…</option>
            {phases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.is_active ? "" : " (inactive)"}
              </option>
            ))}
          </FloatingSelect>
          <FloatingInput
            id="group-sort"
            label="Order (lower shows first)"
            type="number"
            min={0}
            value={form.data.sort_order as string}
            onChange={(e) => form.setData("sort_order", e.target.value)}
            error={errors.sort_order}
          />
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={form.data.is_active as boolean} onChange={(e) => form.setData("is_active", e.target.checked)} />
            Active (shown in the header menu)
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="flex-1 rounded-lg border border-[#0A1F1C]/12 py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px]"
            >
              Back
            </button>
            <button
              disabled={form.processing}
              className="flex-1 rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50 md:py-2 md:text-[13.5px]"
            >
              {form.processing ? "Saving…" : "Save group"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

const BLANK_PHASE = { name: "", tagline: "", description: "", accent: "#373461", is_active: true, sort_order: "" };

/** Add / edit / delete the primary categories themselves. */
function CategoriesModal({ phases, onClose }: { phases: ServicePhase[]; onClose: () => void }) {
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const form = useForm<Record<string, string | boolean>>({ ...BLANK_PHASE });
  const errors = form.errors as Record<string, string>;

  function startNew() {
    form.clearErrors();
    form.setData({ ...BLANK_PHASE });
    setEditingId("new");
  }

  function startEdit(p: ServicePhase) {
    form.clearErrors();
    form.setData({
      name: p.name,
      tagline: p.tagline ?? "",
      description: p.description ?? "",
      accent: p.accent ?? "#373461",
      is_active: p.is_active,
      sort_order: String(p.sort_order ?? ""),
    });
    setEditingId(p.id);
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const options = { preserveScroll: true, onSuccess: () => setEditingId(null) };

    if (editingId === "new") {
      form.post(route("admin.service-phases.store"), options);
    } else if (editingId !== null) {
      form.patch(route("admin.service-phases.update", editingId), options);
    }
  }

  function remove(p: ServicePhase) {
    if (confirm(`Delete the "${p.name}" category?`)) {
      router.delete(route("admin.service-phases.destroy", p.id), { preserveScroll: true });
    }
  }

  return (
    <Modal title="Primary categories" onClose={onClose}>
      <p className="mb-3 text-[12.5px] text-[#0A1F1C]/50">
        These are the columns of the header Services dropdown (e.g. START, OPERATE, GROW). Each service type is placed
        under one.
      </p>

      {errors.category && (
        <p className="mb-3 rounded-lg bg-[#B3401F]/8 px-3 py-2 text-[12.5px] text-[#B3401F]">{errors.category}</p>
      )}

      {editingId === null ? (
        <>
          <ul className="mb-4 divide-y divide-[#0A1F1C]/6 rounded-xl border border-[#0A1F1C]/8">
            {phases.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.accent ?? "#373461" }} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">
                      {p.name}
                      {!p.is_active && <span className="ml-2 text-[11px] text-[#0A1F1C]/40">inactive</span>}
                    </span>
                    <span className="block text-[11.5px] text-[#0A1F1C]/45">
                      {p.service_types_count} service type{p.service_types_count === 1 ? "" : "s"}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 gap-3 text-[12.5px] font-semibold">
                  <button type="button" onClick={() => startEdit(p)} className="text-[#373461]">
                    Edit
                  </button>
                  <button type="button" onClick={() => remove(p)} className="text-[#B3401F]">
                    Delete
                  </button>
                </span>
              </li>
            ))}
            {phases.length === 0 && <li className="px-3 py-4 text-center text-[13px] text-[#0A1F1C]/40">No categories yet.</li>}
          </ul>
          <button
            type="button"
            onClick={startNew}
            className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white md:py-2 md:text-[13.5px]"
          >
            Add category
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FloatingInput
            id="phase-name"
            label="Name (e.g. START)"
            value={form.data.name as string}
            onChange={(e) => form.setData("name", e.target.value)}
            error={errors.name}
          />
          <FloatingInput
            id="phase-tagline"
            label="Tagline"
            value={form.data.tagline as string}
            onChange={(e) => form.setData("tagline", e.target.value)}
            error={errors.tagline}
          />
          <FloatingTextarea
            id="phase-description"
            label="Short description shown under the heading"
            rows={3}
            value={form.data.description as string}
            onChange={(e) => form.setData("description", e.target.value)}
            error={errors.description}
          />
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-[13px]">
              Colour
              <input
                type="color"
                value={form.data.accent as string}
                onChange={(e) => form.setData("accent", e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border border-[#0A1F1C]/12"
              />
            </label>
            <div className="flex-1">
              <FloatingInput
                id="phase-sort"
                label="Order (lower shows first)"
                type="number"
                min={0}
                value={form.data.sort_order as string}
                onChange={(e) => form.setData("sort_order", e.target.value)}
                error={errors.sort_order}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={form.data.is_active as boolean}
              onChange={(e) => form.setData("is_active", e.target.checked)}
            />
            Active (shown in the header menu)
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="flex-1 rounded-lg border border-[#0A1F1C]/12 py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px]"
            >
              Back
            </button>
            <button
              disabled={form.processing}
              className="flex-1 rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50 md:py-2 md:text-[13.5px]"
            >
              {form.processing ? "Saving…" : "Save category"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function Index({ serviceTypes, servicePhases, serviceGroups = [], filters }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ServiceType | null>(null);
  const [managingCategories, setManagingCategories] = useState(false);
  const [managingGroups, setManagingGroups] = useState(false);
  const [search, setSearch] = useState(filters.search ?? "");

  const createForm = useForm({
    name: "",
    description: "",
    service_phase_id: "",
    new_phase_name: "",
    intake_schema: "",
  });
  const editForm = useForm({
    name: "",
    description: "",
    is_active: true,
    service_phase_id: "",
    new_phase_name: "",
    intake_schema: "",
  });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (jsonError(createForm.data.intake_schema)) return;
    if (createForm.data.service_phase_id === NEW_CATEGORY && !createForm.data.new_phase_name.trim()) {
      createForm.setError("new_phase_name", "Enter a name for the new category.");
      return;
    }

    createForm.transform((d) => ({
      ...d,
      service_phase_id: d.service_phase_id === NEW_CATEGORY ? "" : d.service_phase_id,
      new_phase_name: d.service_phase_id === NEW_CATEGORY ? d.new_phase_name : "",
    }));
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
      service_phase_id: type.service_phase_id ? String(type.service_phase_id) : "",
      new_phase_name: "",
      intake_schema: type.intake_schema ? JSON.stringify(type.intake_schema, null, 2) : "",
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    if (jsonError(editForm.data.intake_schema)) return;
    if (editForm.data.service_phase_id === NEW_CATEGORY && !editForm.data.new_phase_name.trim()) {
      editForm.setError("new_phase_name", "Enter a name for the new category.");
      return;
    }

    editForm.transform((d) => ({
      ...d,
      service_phase_id: d.service_phase_id === NEW_CATEGORY ? "" : d.service_phase_id,
      new_phase_name: d.service_phase_id === NEW_CATEGORY ? d.new_phase_name : "",
    }));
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
            onClick={() => setManagingCategories(true)}
            className="flex items-center gap-1.5 rounded-xl border border-[#373461]/25 px-3 py-1.5 text-[12.5px] font-semibold text-[#373461] md:px-4 md:py-2 md:text-[13.5px]"
          >
            <Layers size={15} />
            Manage categories
          </button>
          <button
            onClick={() => setManagingGroups(true)}
            className="flex items-center gap-1.5 rounded-xl border border-[#373461]/25 px-3 py-1.5 text-[12.5px] font-semibold text-[#373461] md:px-4 md:py-2 md:text-[13.5px]"
          >
            <ListTree size={15} />
            Dropdown groups
          </button>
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
              <th className="px-4 py-3">Primary category</th>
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
                <td data-cell="meta" data-label="Primary category" className="px-4 py-3">
                  {t.service_phase ? (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#0A1F1C]/70">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.service_phase.accent ?? "#373461" }} />
                      {t.service_phase.name}
                    </span>
                  ) : (
                    <span className="text-[#0A1F1C]/30">Not in menu</span>
                  )}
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
            <PhaseField
              id="create-type-phase"
              phases={servicePhases}
              value={createForm.data.service_phase_id}
              newName={createForm.data.new_phase_name}
              onChange={(v) => createForm.setData("service_phase_id", v)}
              onNewName={(v) => createForm.setData("new_phase_name", v)}
              error={createForm.errors.service_phase_id ?? createForm.errors.new_phase_name}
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

      {managingCategories && <CategoriesModal phases={servicePhases} onClose={() => setManagingCategories(false)} />}
      {managingGroups && <GroupsModal groups={serviceGroups} phases={servicePhases} onClose={() => setManagingGroups(false)} />}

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
            <PhaseField
              id="edit-type-phase"
              phases={servicePhases}
              value={editForm.data.service_phase_id}
              newName={editForm.data.new_phase_name}
              onChange={(v) => editForm.setData("service_phase_id", v)}
              onNewName={(v) => editForm.setData("new_phase_name", v)}
              error={editForm.errors.service_phase_id ?? editForm.errors.new_phase_name}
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
