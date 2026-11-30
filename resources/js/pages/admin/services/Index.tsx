import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Archive, RotateCcw, Trash2, Package as PackageIcon, LucideIcon } from "lucide-react";
import * as Icons from "lucide-react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ExportControls, { ExportColumn } from "@/components/admin/export-controls";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";

import { route } from "ziggy-js";
import { INTAKE_QUESTION_TYPES, questionShapeErrors } from "@/lib/intake-questions";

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

interface IntakeSchema {
  questions?: unknown[];
  required_documents?: unknown[];
}

interface ServiceType {
  id: number;
  name: string;
  intake_schema?: IntakeSchema | null;
  service_phase?: { name: string; is_active: boolean } | null;
}

/** A Services-dropdown group (e.g. START > Company Formation) a service can be filed under. */
interface ServiceGroup {
  id: number;
  name: string;
  phase: string | null;
  is_active: boolean;
}

interface Service {
  id: number;
  reference: string;
  name: string;
  icon: string | null;
  description: string | null;
  detailed_description: string | null;
  page_extras: { timeline?: string; benefits?: { title: string; body: string }[]; faqs?: { q: string; a: string }[] } | null;
  intake_schema: IntakeSchema | null;
  price: number | null;
  is_active: boolean;
  sort_order: number;
  service_type_id: number | null;
  service_type?: ServiceType | null;
  service_group_id: number | null;
  service_group?: { id: number; name: string; is_active: boolean; service_phase?: { name: string; is_active: boolean } | null } | null;
  packages_count: number;
  deleted_at?: string | null;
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
  serviceGroups: ServiceGroup[];
  filters: { search?: string; service_type_id?: string; service_group_id?: string; with_trashed?: string | boolean };
  analytics: Analytics;
}

const EXPORT_COLUMNS: ExportColumn[] = [
  { label: "Reference", key: "reference" },
  { label: "Name", key: "name" },
  { label: "Icon", key: "icon", format: (row: Service) => row.icon ?? "—" },
  { label: "Type", key: "service_type", format: (row: Service) => row.service_type?.name ?? "—" },
  { label: "Dropdown group", key: "service_group", format: (row: Service) => dropdownPath(row) ?? "Not in dropdown" },
  { label: "Price", key: "price", format: (row: Service) => (row.price == null ? "Quote per job" : `₦${Number(row.price).toLocaleString()}`) },
  { label: "Packages", key: "packages_count" },
  { label: "Status", key: "is_active", format: (row: Service) => (row.is_active ? "Active" : "Inactive") },
];

/**
 * Where the header Services dropdown lists this service ("START › Company
 * Formation"), or null when it isn't listed. Mirrors buildPhases() in
 * constants/service-phases.js: an active group under an active phase wins;
 * a service with NO group falls back to its service type's phase; anything
 * else is left out. (Inactive services are never listed -- see is_active.)
 */
function dropdownPath(s: Service): string | null {
  const g = s.service_group;
  if (g) {
    const phase = g.service_phase;
    return g.is_active && phase?.is_active ? `${phase.name} › ${g.name}` : null;
  }
  const t = s.service_type;
  if (t?.service_phase?.is_active) return `${t.service_phase.name} › ${t.name} (by service type)`;
  return null;
}

/**
 * Select options for "Services dropdown group", grouped by primary category
 * like the dropdown's columns. Each category lists its nav groups AND the
 * service types created under it ("Name — service type"), so a service type
 * added in Admin > Service Types can be picked here straight away: choosing
 * one files the service under that type's entry in the menu (see
 * applyPlacement). Types with no category fall under "Additional services".
 */
function GroupOptions({ groups, types }: { groups: ServiceGroup[]; types: ServiceType[] }) {
  const byPhase = new Map<string, { groups: ServiceGroup[]; types: ServiceType[] }>();
  const bucket = (key: string) => {
    if (!byPhase.has(key)) byPhase.set(key, { groups: [], types: [] });
    return byPhase.get(key)!;
  };
  groups.forEach((g) => bucket(g.phase ?? "No phase").groups.push(g));
  types.forEach((t) => bucket(t.service_phase?.name ?? "Additional services").types.push(t));

  return (
    <>
      <option value="">No placement (no service type)</option>
      {[...byPhase.entries()].map(([phase, list]) => (
        <optgroup key={phase} label={phase}>
          {list.groups.map((g) => (
            <option key={"g" + g.id} value={"g:" + g.id}>
              {g.name}
              {!g.is_active ? " (inactive)" : ""}
            </option>
          ))}
          {list.types.map((t) => (
            <option key={"t" + t.id} value={"t:" + t.id}>
              {t.name} — service type
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

/** What the placement select shows: the chosen group, else the service type the service is listed by. */
function placementValue(data: { service_group_id: number | string; service_type_id: number | string }): string {
  if (data.service_group_id !== "" && data.service_group_id != null) return "g:" + data.service_group_id;
  if (data.service_type_id !== "" && data.service_type_id != null) return "t:" + data.service_type_id;
  return "";
}

/** A group sets service_group_id; a service type sets service_type_id and clears the group (it is then listed by its type). */
function applyPlacement(form: { setData: (key: any, value: any) => void }, value: string) {
  if (value.startsWith("g:")) {
    form.setData("service_group_id", value.slice(2));
  } else if (value.startsWith("t:")) {
    form.setData("service_type_id", value.slice(2));
    form.setData("service_group_id", "");
  } else {
    form.setData("service_group_id", "");
  }
}

const GROUP_HELP =
  "Where the header Services dropdown lists this service (only active services are shown there). Pick a group, or a service type to list it under that type — new service types appear here as soon as they are created.";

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

/** Same "only validate that it parses" check as service-types' intake_schema field. */
function jsonError(raw: string): string | null {
  if (raw.trim() === "") return null;
  try {
    JSON.parse(raw);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Invalid JSON";
  }
}

const PAGE_EXTRAS_PLACEHOLDER = `{
  "timeline": "2 – 3 Days",
  "benefits": [
    { "title": "Fast turnaround", "body": "Most filings complete within..." }
  ],
  "faqs": [
    { "q": "How long does this take?", "a": "..." }
  ]
}`;

/**
 * Raw-JSON-textarea for services.page_extras, same shape/validation
 * pattern as service-types' IntakeSchemaField — drives the public
 * service-detail page's benefits grid and FAQ accordion sections. Leave
 * blank (or omit either key) to skip the corresponding section; the
 * page's 3-step process block needs no data here at all.
 */
function PageExtrasField({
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
        Page extras — benefits & FAQs (JSON, optional)
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={PAGE_EXTRAS_PLACEHOLDER}
        rows={10}
        spellCheck={false}
        className={`w-full rounded-lg border px-3 py-2 font-mono text-[12.5px] leading-relaxed outline-none focus:border-[#373461] ${
          localError || serverError ? "border-[#B3401F]" : "border-[#0A1F1C]/12"
        }`}
      />
      <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
        Drives the benefits grid and FAQ accordion on this service's public detail page. Leave a key out (or the
        whole field blank) to skip that section.
      </p>
      {(localError || serverError) && (
        <p className="mt-1 text-[12px] text-[#B3401F]">{serverError ?? `Invalid JSON — ${localError}`}</p>
      )}
    </div>
  );
}

const INTAKE_OVERRIDE_PLACEHOLDER = `{
  "questions": [
    { "key": "pages_needed", "label": "How many pages do you need?", "type": "select", "options": ["1-5", "6-10", "10+"] },
    { "key": "has_logo", "label": "Do you already have a logo?", "type": "radio", "options": ["Yes", "No"] },
    { "key": "contact_email", "label": "Contact email", "type": "email", "required": true },
    { "key": "launch_date", "label": "Target launch date", "type": "date" },
    { "key": "channels", "label": "Where do you promote?", "type": "multiselect", "options": ["Facebook", "Instagram"], "other": true },
    { "key": "accept_terms", "label": "I confirm the details above are correct", "type": "checkbox", "required": true },
    { "key": "reference_site", "label": "A site you like (optional)", "type": "text" }
  ],
  "required_documents": [
    { "type": "brand_guidelines", "label": "Brand guidelines", "required": false }
  ]
}

Question types: ${INTAKE_QUESTION_TYPES.join(", ")}`;

/**
 * Shape check for the override. The server only verifies that the JSON
 * parses (Service::getIntakeQuestionsAttribute() degrades a bad shape to
 * "no questions"), which would hide a typo until a client hit the form —
 * so mistakes the client page can't render are caught here, before saving.
 */
function intakeShapeErrors(raw: string): string[] {
  if (raw.trim() === "") return [];
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    return []; // reported separately by jsonError()
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return ['Must be an object like { "questions": [...], "required_documents": [...] }.'];
  }

  const errors: string[] = [];
  const questions = data.questions ?? [];
  const docs = data.required_documents ?? [];
  if (!Array.isArray(questions)) errors.push('"questions" must be a list.');
  if (!Array.isArray(docs)) errors.push('"required_documents" must be a list.');

  if (Array.isArray(questions)) {
    errors.push(...questionShapeErrors(questions));
  }

  if (Array.isArray(docs)) {
    const seen = new Set<string>();
    docs.forEach((d: any, i: number) => {
      const n = i + 1;
      if (!d || typeof d !== "object") return errors.push(`Document ${n} must be an object.`);
      if (typeof d.type !== "string" || d.type.trim() === "") errors.push(`Document ${n} needs a "type".`);
      else if (seen.has(d.type)) errors.push(`Document ${n}: the type "${d.type}" is used more than once.`);
      else seen.add(d.type);
      if (typeof d.label !== "string" || d.label.trim() === "") errors.push(`Document ${n} needs a "label".`);
    });
  }

  return errors;
}

/** First problem blocking a save, or null. */
function intakeError(raw: string): string | null {
  return jsonError(raw) ?? intakeShapeErrors(raw)[0] ?? null;
}

/**
 * Per-service intake override (services.intake_schema). Blank = inherit the
 * service type's questions and documents; anything else replaces them
 * entirely for this one service — including `{"questions": []}` to ask
 * nothing at all.
 */
function IntakeOverrideField({
  id,
  value,
  onChange,
  serverError,
  type,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  serverError?: string;
  type: ServiceType | null;
}) {
  const parseError = useMemo(() => jsonError(value), [value]);
  const shapeErrors = useMemo(() => intakeShapeErrors(value), [value]);
  const hasError = Boolean(parseError || shapeErrors.length || serverError);

  const typeQuestions = type?.intake_schema?.questions?.length ?? 0;
  const typeDocs = type?.intake_schema?.required_documents?.length ?? 0;
  const typeLabel = type ? `"${type.name}"` : "its service type";

  function copyFromType() {
    const base = type?.intake_schema ?? { questions: [], required_documents: [] };
    onChange(JSON.stringify(base, null, 2));
  }

  const btn =
    "rounded-lg border border-[#0A1F1C]/12 px-2.5 py-1 text-[12px] font-medium text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/5";

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
        Intake questions — override (JSON, optional)
      </label>
      <div className="mb-2 flex flex-wrap gap-1.5">
        <button type="button" onClick={copyFromType} className={btn}>
          Start from {typeLabel} questions
        </button>
        <button
          type="button"
          onClick={() => onChange(JSON.stringify({ questions: [], required_documents: [] }, null, 2))}
          className={btn}
        >
          Ask nothing
        </button>
        <button type="button" onClick={() => onChange("")} className={btn}>
          Inherit from type
        </button>
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={INTAKE_OVERRIDE_PLACEHOLDER}
        rows={10}
        spellCheck={false}
        className={`w-full rounded-lg border px-3 py-2 font-mono text-[12.5px] leading-relaxed outline-none focus:border-[#373461] ${
          hasError ? "border-[#B3401F]" : "border-[#0A1F1C]/12"
        }`}
      />
      <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
        {value.trim() === ""
          ? `Blank: this service uses ${typeLabel}'s ${typeQuestions} question${typeQuestions === 1 ? "" : "s"} and ${typeDocs} document${typeDocs === 1 ? "" : "s"}.`
          : "Replaces the service type's questions and required documents for this service only. Use a unique label and key per question if you don't want it merged with the same question on another service in a cart."}
      </p>
      {parseError && <p className="mt-1 text-[12px] text-[#B3401F]">Invalid JSON — {parseError}</p>}
      {!parseError && shapeErrors.length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[12px] text-[#B3401F]">
          {shapeErrors.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}
      {serverError && <p className="mt-1 text-[12px] text-[#B3401F]">{serverError}</p>}
    </div>
  );
}

export default function Index({ services, serviceTypes, serviceGroups, filters, analytics }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [search, setSearch] = useState(filters.search ?? "");
  const [searching, setSearching] = useState(false);
  const mounted = useRef(false);
  const showArchived = !!filters.with_trashed && filters.with_trashed !== "0";
  // Latest filters, so a debounced search never fires with stale type/group values.
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const createForm = useForm({
    service_type_id: serviceTypes[0]?.id ?? "",
    service_group_id: "" as number | string,
    name: "",
    icon: "",
    description: "",
    detailed_description: "",
    page_extras: "",
    intake_schema: "",
    price: "",
  });

  const editForm = useForm({
    service_type_id: "" as number | string,
    service_group_id: "" as number | string,
    name: "",
    icon: "",
    description: "",
    detailed_description: "",
    page_extras: "",
    intake_schema: "",
    price: "",
    is_active: true,
  });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (jsonError(createForm.data.page_extras) || intakeError(createForm.data.intake_schema)) return;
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
      service_type_id: service.service_type_id ?? "",
      service_group_id: service.service_group_id ?? "",
      name: service.name,
      icon: service.icon || "",
      description: service.description || "",
      detailed_description: service.detailed_description || "",
      page_extras: service.page_extras ? JSON.stringify(service.page_extras, null, 2) : "",
      intake_schema: service.intake_schema ? JSON.stringify(service.intake_schema, null, 2) : "",
      price: service.price == null ? "" : String(service.price),
      is_active: service.is_active,
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: nothing being edited
    if (jsonError(editForm.data.page_extras) || intakeError(editForm.data.intake_schema)) return;

    editForm.patch(route("admin.services.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function restore(service: Service) {
    router.patch(route("admin.services.restore", service.id), {}, { preserveScroll: true });
  }

  function destroyForever(service: Service) {
    if (
      confirm(
        `Permanently delete ${service.name}? This cannot be undone. It is also removed from any package that includes it.`
      )
    ) {
      router.delete(route("admin.services.force-delete", service.id), { preserveScroll: true });
    }
  }

  function destroy(service: Service) {
    if (confirm(`Archive ${service.name}? Packages that include it keep the reference.`)) {
      router.delete(route("admin.services.destroy", service.id), { preserveScroll: true });
    }
  }

  function applyFilters(next: Partial<{ search: string; service_type_id: string; service_group_id: string; with_trashed: string }>) {
    router.get(
      route("admin.services.index"),
      {
        search: filtersRef.current.search ?? "",
        service_type_id: filtersRef.current.service_type_id ?? "",
        service_group_id: filtersRef.current.service_group_id ?? "",
        with_trashed: showArchived ? "1" : "",
        ...next,
      },
      {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        // Only the table + active filters change; skip the analytics/options.
        only: ["services", "filters"],
        onStart: () => setSearching(true),
        onFinish: () => setSearching(false),
      }
    );
  }

  // Live search: query the server (all services, every page) shortly after
  // the admin stops typing. A new request cancels any one still in flight.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const term = search.trim();
    if (term === (filtersRef.current.search ?? "").trim()) return;

    const timer = setTimeout(() => applyFilters({ search: term }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <>
      <Head title="Services" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Services</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Individual services offered to clients, priced and grouped into packages.
        </p>
      </div>

      {/* Analytics */}
      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:gap-3 md:grid-cols-4">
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
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters({ search: search.trim() })}
            placeholder="Search name, reference, type, group…"
            aria-label="Search services"
            className="rounded-lg border border-[#0A1F1C]/12 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13px]"
          />
          {searching && <span className="text-[12px] text-[#0A1F1C]/40">Searching…</span>}
          <select
            value={filters.service_type_id ?? ""}
            onChange={(e) => applyFilters({ service_type_id: e.target.value })}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="">All types</option>
            {serviceTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={filters.service_group_id ?? ""}
            onChange={(e) => applyFilters({ service_group_id: e.target.value })}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3 md:py-2 md:text-[13px]"
          >
            <option value="">All dropdown groups</option>
            <option value="none">Not in the dropdown</option>
            {serviceGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.phase ? `${g.phase} › ` : ""}
                {g.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-[12.5px] text-[#0A1F1C]/70 md:text-[13px]">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => applyFilters({ with_trashed: e.target.checked ? "1" : "" })}
            />
            Show archived
          </label>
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
            className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
          >
            Add service
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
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
                  <td data-cell="hidden" className="px-4 py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#373461]/8 text-[#373461]">
                      <Icon size={16} />
                    </div>
                  </td>
                  <td data-cell="meta" data-label="Reference" className="px-4 py-3 font-medium">{s.reference}</td>
                  <td data-cell="title" className="px-4 py-3">
                    <p>{s.name}</p>
                    <p data-rt-sub className="text-[#0A1F1C]/50">{s.service_type?.name ?? "—"}</p>
                    <p data-rt-sub className={dropdownPath(s) ? "text-[#0A1F1C]/50" : "text-[#B3401F]/70"}>
                      {dropdownPath(s) ? `Dropdown: ${dropdownPath(s)}` : "Not in the Services dropdown"}{!s.is_active && dropdownPath(s) ? " (hidden while inactive)" : ""}
                    </p>
                  </td>
                  <td data-cell="meta" data-label="Price" className="px-4 py-3">
                    {s.price == null ? (
                      <span className="text-[#0A1F1C]/40">Quote per job</span>
                    ) : (
                      `₦${Number(s.price).toLocaleString()}`
                    )}
                  </td>
                  <td data-cell="status" className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        s.is_active ? "bg-[#EAE9F4] text-[#373461]" : "bg-[#F1F1EF] text-[#0A1F1C]/40"
                      }`}
                    >
                      {s.deleted_at ? "Archived" : s.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td data-cell="actions" className="px-4 py-3 text-right">
                    <RowActions
                      label={`Actions for ${s.name}`}
                      actions={
                        s.deleted_at
                          ? [
                              { label: "Restore service", icon: <RotateCcw size={16} />, onClick: () => restore(s) },
                              { label: "Delete permanently", icon: <Trash2 size={16} />, tone: "danger", onClick: () => destroyForever(s) },
                            ]
                          : [
                              { label: "Edit service", icon: <Pencil size={16} />, onClick: () => openEdit(s) },
                              { label: "Archive service", icon: <Archive size={16} />, tone: "danger", onClick: () => destroy(s) },
                            ]
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ResponsiveTable>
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
            <div>
              <FloatingSelect
                id="create-service-group"
                label="Services dropdown group"
                value={placementValue(createForm.data)}
                onChange={(e) => applyPlacement(createForm, e.target.value)}
                error={createForm.errors.service_group_id}
              >
                <GroupOptions groups={serviceGroups} types={serviceTypes} />
              </FloatingSelect>
              <p className="mt-1 text-[12px] text-[#0A1F1C]/40">{GROUP_HELP}</p>
            </div>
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
              <FloatingTextarea
                id="create-service-detailed-description"
                label="Detailed description (optional)"
                rows={6}
                value={createForm.data.detailed_description}
                onChange={(e) => createForm.setData("detailed_description", e.target.value)}
                error={createForm.errors.detailed_description}
              />
              <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
                Longer copy shown in its own "About this service" section on the public service page. Leave blank to
                show only the short description above.
              </p>
            </div>
            <PageExtrasField
              id="create-service-page-extras"
              value={createForm.data.page_extras}
              onChange={(v) => createForm.setData("page_extras", v)}
              serverError={createForm.errors.page_extras}
            />
            <IntakeOverrideField
              id="create-service-intake-schema"
              value={createForm.data.intake_schema}
              onChange={(v) => createForm.setData("intake_schema", v)}
              serverError={createForm.errors.intake_schema}
              type={serviceTypes.find((t) => String(t.id) === String(createForm.data.service_type_id)) ?? null}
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
              className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50"
            >
              {createForm.processing ? "Saving…" : "Save service"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-4">
            <FloatingSelect
              id="edit-service-type"
              label="Service type"
              value={editForm.data.service_type_id}
              onChange={(e) => editForm.setData("service_type_id", e.target.value)}
              error={editForm.errors.service_type_id}
            >
              {editing.service_type_id == null && <option value="">No type</option>}
              {/* serviceTypes only lists active types — keep the current one selectable if it has since been deactivated */}
              {editing.service_type && !serviceTypes.some((t) => t.id === editing.service_type!.id) && (
                <option value={editing.service_type.id}>{editing.service_type.name} (inactive)</option>
              )}
              {serviceTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </FloatingSelect>
            <div>
              <FloatingSelect
                id="edit-service-group"
                label="Services dropdown group"
                value={placementValue(editForm.data)}
                onChange={(e) => applyPlacement(editForm, e.target.value)}
                error={editForm.errors.service_group_id}
              >
                <GroupOptions groups={serviceGroups} types={serviceTypes} />
              </FloatingSelect>
              <p className="mt-1 text-[12px] text-[#0A1F1C]/40">{GROUP_HELP}</p>
            </div>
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
              <FloatingTextarea
                id="edit-service-detailed-description"
                label="Detailed description (optional)"
                rows={6}
                value={editForm.data.detailed_description}
                onChange={(e) => editForm.setData("detailed_description", e.target.value)}
                error={editForm.errors.detailed_description}
              />
              <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
                Longer copy shown in its own "About this service" section on the public service page. Leave blank to
                show only the short description above.
              </p>
            </div>
            <PageExtrasField
              id="edit-service-page-extras"
              value={editForm.data.page_extras}
              onChange={(v) => editForm.setData("page_extras", v)}
              serverError={editForm.errors.page_extras}
            />
            <IntakeOverrideField
              id="edit-service-intake-schema"
              value={editForm.data.intake_schema}
              onChange={(v) => editForm.setData("intake_schema", v)}
              serverError={editForm.errors.intake_schema}
              type={serviceTypes.find((t) => String(t.id) === String(editForm.data.service_type_id)) ?? null}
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
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:p-4">
      <p className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</p>
      <p className="mt-0.5 truncate text-lg font-semibold md:mt-1 md:text-[20px]" style={{ color: accent }}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[10.5px] text-[#0A1F1C]/40 md:text-[11.5px]">{sub}</p>}
    </div>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Services", href: "/admin/services" },
  ],
};