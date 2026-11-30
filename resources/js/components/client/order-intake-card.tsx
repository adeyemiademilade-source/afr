import { router } from "@inertiajs/react";
import { Loader2, Pencil, Save, X } from "lucide-react";
import { useState } from "react";
import { route } from "ziggy-js";
import CommentThread, {
  type CommentMap,
  commentKey,
  ORDER_ROUTES,
  type OrderScope,
} from "@/components/client/order-comments";
import { IntakeField } from "@/components/intake/intake-field";
import type { IntakeGroupField, IntakeQuestion } from "@/lib/intake-questions";

// Mirrors App\Support\OrderComments::intakeRows(). type/options/editable
// are only sent on the client's own order page — the admin page and the
// registration page pass the plain {key,label,value} rows.
export type IntakeRow = {
  key: string;
  label: string;
  value: string | null;
  type?: string;
  options?: string[] | null;
  editable?: boolean;
  // Extra schema attributes for the richer field types (repeatable groups,
  // "Other" choices, ...) — see lib/intake-questions.ts.
  fields?: IntakeGroupField[] | null;
  other?: boolean | null;
  required?: boolean | null;
  placeholder?: string | null;
  add_label?: string | null;
  min_entries?: number | null;
  max_entries?: number | null;
};

const INPUT =
  "mt-1 w-full rounded-xl border border-[#0A1F1C]/20 bg-white px-3 py-2 text-[15px] text-[#0A1F1C] outline-none focus:border-[#373461]";

/**
 * The client's own answers to the intake questions they were asked when
 * ordering, labelled with the question text (server-side pairing — see
 * App\Support\IntakeAnswers). Renders nothing for an order with no
 * questions and no answers.
 *
 * Given an `orderId`, it becomes the client's editable "Your responses"
 * card: an Edit button (when `canEdit`) that turns the editable rows into
 * inputs, and a comment thread under each row. Without one it's the
 * plain read-only list the admin and registration pages use.
 */
export default function OrderIntakeCard({
  intake,
  orderId,
  canEdit = false,
  comments = {},
  scope = "service-order",
  title,
}: {
  intake: IntakeRow[];
  orderId?: number;
  canEdit?: boolean;
  comments?: CommentMap;
  scope?: OrderScope;
  /** Heading override. Defaults to "Your responses" for the client (editable card) and "Client Response" for staff. */
  title?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  if (intake.length === 0) return null;

  // The client's own order page passes an orderId; the admin/staff pages don't.
  const heading = title ?? (orderId !== undefined ? "Your responses" : "Client Response");

  const editableRows = intake.filter((row) => row.editable);
  const showEdit = orderId !== undefined && canEdit && editableRows.length > 0;

  const startEditing = () => {
    setAnswers(Object.fromEntries(editableRows.map((row) => [row.key, row.value ?? ""])));
    setErrors({});
    setEditing(true);
  };

  const save = () => {
    if (orderId === undefined) return;

    setSaving(true);
    router.patch(
      route(ORDER_ROUTES[scope].answers, orderId),
      { answers },
      {
        preserveScroll: true,
        onSuccess: () => setEditing(false),
        onError: (errs) => setErrors(errs as Record<string, string>),
        onFinish: () => setSaving(false),
      },
    );
  };

  const field = (row: IntakeRow) => {
    const value = answers[row.key] ?? "";
    const set = (next: string) => setAnswers((prev) => ({ ...prev, [row.key]: next }));

    const question: IntakeQuestion = {
      key: row.key,
      label: row.label,
      type: (row.type as IntakeQuestion["type"]) ?? "text",
      options: row.options ?? undefined,
      fields: row.fields ?? undefined,
      other: row.other ?? undefined,
      required: row.required ?? undefined,
      placeholder: row.placeholder ?? undefined,
      add_label: row.add_label ?? undefined,
      min_entries: row.min_entries ?? undefined,
      max_entries: row.max_entries ?? undefined,
    };

    // A checkbox's statement is the row label already shown above it.
    const shown = question.type === "checkbox" ? { ...question, label: "Confirmed" } : question;

    return <IntakeField question={shown} value={value} onChange={set} variant="portal" className={INPUT} />;
  };

  return (
    <section className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <h2 className="text-[13px] font-semibold text-[#0A1F1C]">{heading}</h2>
        {showEdit && !editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#373461] hover:underline"
          >
            <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
            Edit responses
          </button>
        )}
      </div>

      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {intake.map((row) => {
          const isEditingRow = editing && row.editable;

          return (
            <div key={row.key} className="min-w-0">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#0A1F1C]/40">{row.label}</dt>
              <dd className="mt-0.5 whitespace-pre-line break-words text-[13px] md:mt-1 md:text-[14px] text-[#0A1F1C]">
                {isEditingRow ? (
                  <>
                    {field(row)}
                    {errors[`answers.${row.key}`] && (
                      <div className="mt-1 text-[12px] text-[#B3401F]">{errors[`answers.${row.key}`]}</div>
                    )}
                  </>
                ) : (
                  (row.value ?? <span className="text-[#0A1F1C]/30">Not provided</span>)
                )}
              </dd>

              {orderId !== undefined && (
                <CommentThread
                  orderId={orderId}
                  scope={scope}
                  target={{ type: "answer", key: row.key }}
                  comments={comments[commentKey({ type: "answer", key: row.key })] ?? []}
                />
              )}
            </div>
          );
        })}
      </dl>

      {editing && (
        <div className="mt-5 flex items-center gap-3 border-t border-[#0A1F1C]/8 pt-4">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold md:px-4 md:py-2 md:text-[14px] text-white disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{saving ? "Saving…" : "Save changes"}</span>
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex items-center gap-1.5 text-[13px] text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
          >
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
