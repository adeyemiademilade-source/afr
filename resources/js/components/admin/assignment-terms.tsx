import { FormEvent } from "react";
import { useForm } from "@inertiajs/react";
import { route } from "ziggy-js";
import Modal from "@/components/admin/modal";

const fieldClass =
  "w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px] text-[#0A1F1C] transition focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";
const labelClass = "mb-1 block text-[11.5px] font-medium text-[#0A1F1C]/60";

/** ISO timestamp or date string -> the YYYY-MM-DD an <input type="date"> needs. */
export function toDateInput(value?: string | null): string {
  return value ? value.slice(0, 10) : "";
}

export function today(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

interface FieldsProps {
  idPrefix: string;
  dueAt: string;
  scopeNotes: string;
  onDueAt: (value: string) => void;
  onScopeNotes: (value: string) => void;
  errors?: { due_at?: string; scope_notes?: string };
  /** A date already on file may legitimately be in the past; a new one may not. */
  minDate?: string;
}

/** Due date + scope notes — the terms the vendor is asked to accept. */
export function AssignmentTermsFields({ idPrefix, dueAt, scopeNotes, onDueAt, onScopeNotes, errors, minDate }: FieldsProps) {
  return (
    <>
      <div>
        <label htmlFor={`${idPrefix}-due`} className={labelClass}>
          Due date (optional)
        </label>
        <input
          id={`${idPrefix}-due`}
          type="date"
          min={minDate}
          value={dueAt}
          onChange={(e) => onDueAt(e.target.value)}
          className={fieldClass}
        />
        {errors?.due_at && <p className="mt-1 text-[11px] text-[#B3401F]">{errors.due_at}</p>}
      </div>
      <div>
        <label htmlFor={`${idPrefix}-scope`} className={labelClass}>
          Scope notes (optional)
        </label>
        <textarea
          id={`${idPrefix}-scope`}
          rows={4}
          maxLength={2000}
          value={scopeNotes}
          onChange={(e) => onScopeNotes(e.target.value)}
          placeholder="What the vendor is being asked to deliver"
          className={fieldClass}
        />
        {errors?.scope_notes && <p className="mt-1 text-[11px] text-[#B3401F]">{errors.scope_notes}</p>}
      </div>
    </>
  );
}

interface EditModalProps {
  assignment: { id: number; due_at?: string | null; scope_notes?: string | null; acceptance_status?: string | null };
  title: string;
  onClose: () => void;
}

/** Edit the scope and due date of an existing assignment. */
export function EditAssignmentTermsModal({ assignment, title, onClose }: EditModalProps) {
  const form = useForm({
    due_at: toDateInput(assignment.due_at),
    scope_notes: assignment.scope_notes ?? "",
  });

  const originalDue = toDateInput(assignment.due_at);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.patch(route("admin.job-assignments.update", assignment.id), {
      preserveScroll: true,
      onSuccess: onClose,
    });
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <AssignmentTermsFields
          idPrefix={`edit-terms-${assignment.id}`}
          dueAt={form.data.due_at}
          scopeNotes={form.data.scope_notes}
          onDueAt={(v) => form.setData("due_at", v)}
          onScopeNotes={(v) => form.setData("scope_notes", v)}
          errors={form.errors}
          minDate={form.data.due_at === originalDue ? undefined : today()}
        />
        {assignment.acceptance_status === "accepted" && (
          <p className="text-[12px] text-[#0A1F1C]/50">
            The vendor has already accepted this job. They will be notified of the change; their acceptance stays in place.
          </p>
        )}
        <button
          disabled={form.processing}
          className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50 md:py-2 md:text-[13.5px]"
        >
          {form.processing ? "Saving…" : "Save changes"}
        </button>
      </form>
    </Modal>
  );
}
