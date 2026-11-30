import React, { useEffect, useId, useState } from "react";
import { Plus, X } from "lucide-react";
import {
    IntakeGroupField,
    IntakeQuestion,
    isQuestionVisible,
    joinMulti,
    parseGroup,
    questionType,
    serializeGroup,
    splitMulti,
} from "@/lib/intake-questions";

/**
 * One intake question's input, for every field type the intake schema
 * supports (see lib/intake-questions.ts). Always works with a string
 * value, so callers keep their existing `Record<string, string>` answers.
 *
 * `variant` only picks sizing/label classes so the same component fits
 * the order wizard ("wizard") and the client portal pages ("portal").
 */

export type IntakeVariant = "wizard" | "portal";

const INPUT: Record<IntakeVariant, string> = {
    wizard: "w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#373461]",
    portal: "w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] outline-none focus:border-[#373461]",
};

const LABEL: Record<IntakeVariant, string> = {
    wizard: "mb-1 block text-[13px] font-medium text-[#0A1F1C]/70",
    portal: "mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/60",
};

/**
 * A radio list: one choice, every option visible. With `other`, a final
 * "Other" choice reveals a free-text box and the typed text becomes the
 * answer (same convention as the select type). A non-required question
 * gets a "Clear" link, since a radio can't otherwise be un-picked.
 */
function RadioOptions({
    name,
    label,
    options,
    value,
    onChange,
    other,
    required,
    inputClassName,
    columns = true,
}: {
    name: string;
    label: string;
    options: string[];
    value: string;
    onChange: (v: string) => void;
    other?: boolean;
    required?: boolean;
    inputClassName: string;
    columns?: boolean;
}) {
    const isOther = !!other && value !== "" && !options.includes(value);
    const chosen = isOther || (!!other && value === "Other") ? "Other" : value;

    const optionClass = "flex cursor-pointer items-start gap-2 text-[13px] text-[#0A1F1C]/75";
    const radioClass = "mt-0.5 h-4 w-4 shrink-0 accent-[#373461]";

    return (
        <div className="space-y-2">
            <div role="radiogroup" aria-label={label} className={columns ? "grid gap-2 sm:grid-cols-2" : "grid gap-2"}>
                {options.map((opt) => (
                    <label key={opt} className={optionClass}>
                        <input type="radio" name={name} checked={chosen === opt} onChange={() => onChange(opt)} className={radioClass} />
                        {opt}
                    </label>
                ))}
                {other && (
                    <label className={optionClass}>
                        <input type="radio" name={name} checked={chosen === "Other"} onChange={() => onChange("Other")} className={radioClass} />
                        Other
                    </label>
                )}
            </div>
            {other && chosen === "Other" && (
                <input
                    type="text"
                    value={isOther ? value : ""}
                    onChange={(e) => onChange(e.target.value || "Other")}
                    placeholder="Please specify"
                    className={inputClassName}
                />
            )}
            {!required && value !== "" && (
                <button type="button" onClick={() => onChange("")} className="text-[12px] font-semibold text-[#373461] hover:underline">
                    Clear
                </button>
            )}
        </div>
    );
}

function SimpleInput({
    type,
    field,
    value,
    onChange,
    className,
    placeholder,
    name,
}: {
    type: string;
    field?: IntakeGroupField;
    value: string;
    onChange: (v: string) => void;
    className: string;
    placeholder?: string;
    /** radio only: the group name (must be unique per rendered radio set) */
    name?: string;
}) {
    if (type === "radio") {
        return (
            <RadioOptions
                name={name ?? field?.key ?? "radio"}
                label={field?.label ?? ""}
                options={field?.options ?? []}
                value={value}
                onChange={onChange}
                required={field?.required}
                inputClassName={className}
                columns={false}
            />
        );
    }
    if (type === "textarea") {
        return <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={className} />;
    }
    if (type === "select") {
        return (
            <select value={value} onChange={(e) => onChange(e.target.value)} className={className}>
                <option value="">Select…</option>
                {(field?.options ?? []).map((opt) => (
                    <option key={opt} value={opt}>
                        {opt}
                    </option>
                ))}
            </select>
        );
    }
    const htmlType =
        type === "email"
            ? "email"
            : type === "tel"
              ? "tel"
              : type === "url"
                ? "url"
                : type === "date"
                  ? "date"
                  : type === "time"
                    ? "time"
                    : type === "number"
                      ? "number"
                      : "text";
    return (
        <input
            type={htmlType}
            inputMode={type === "number" ? "numeric" : undefined}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={className}
        />
    );
}

function GroupField({
    question,
    value,
    onChange,
    variant,
}: {
    question: IntakeQuestion;
    value: string;
    onChange: (v: string) => void;
    variant: IntakeVariant;
}) {
    const groupId = useId();
    const fields = question.fields ?? [];
    const min = Math.max(question.min_entries ?? (question.required ? 1 : 0), 1);
    const max = question.max_entries ?? 20;

    const initial = () => {
        const parsed = parseGroup(value, fields);
        while (parsed.length < min) parsed.push({});
        return parsed;
    };

    // Rows live in local state so a freshly added (still blank) row stays on
    // screen; only rows with content are written back into the answer string.
    const [rows, setRows] = useState<Record<string, string>[]>(initial);

    // Re-sync when the answer changes from outside (e.g. a saved draft).
    useEffect(() => {
        if (value !== serializeGroup(rows, fields)) setRows(initial());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    const commit = (next: Record<string, string>[]) => {
        setRows(next);
        onChange(serializeGroup(next, fields));
    };
    const update = (i: number, key: string, v: string) =>
        commit(rows.map((row, idx) => (idx === i ? { ...row, [key]: v } : row)));

    const singular = question.label.replace(/\s*\(.*\)\s*$/, "");

    return (
        <div className="space-y-3">
            {rows.map((row, i) => (
                <div key={i} className="rounded-xl border border-[#0A1F1C]/10 p-3">
                    <div className="mb-2 flex items-center justify-between">
                        <p className="text-[12px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                            {singular} {rows.length > 1 ? i + 1 : ""}
                        </p>
                        {rows.length > min && (
                            <button
                                type="button"
                                aria-label="Remove"
                                onClick={() => commit(rows.filter((_, idx) => idx !== i))}
                                className="text-[#B3401F]"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {fields.map((f) => (
                            <div key={f.key} className={f.type === "textarea" || f.type === "radio" ? "sm:col-span-2" : ""}>
                                <label className={LABEL[variant]}>
                                    <span>{f.label}</span>
                                    {f.required && <span className="text-[#B3401F]"> *</span>}
                                </label>
                                <SimpleInput
                                    type={f.type ?? "text"}
                                    field={f}
                                    value={row[f.key] ?? ""}
                                    onChange={(v) => update(i, f.key, v)}
                                    className={INPUT[variant]}
                                    name={`${groupId}-${i}-${f.key}`}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
            {rows.length < max && (
                <button
                    type="button"
                    onClick={() => setRows([...rows, {}])}
                    className="flex items-center gap-1 text-[13px] font-semibold text-[#373461] hover:underline"
                >
                    <Plus size={14} /> {question.add_label ?? "Add another"}
                </button>
            )}
        </div>
    );
}

export function IntakeField({
    question,
    value,
    onChange,
    variant = "portal",
    className,
}: {
    question: IntakeQuestion;
    value: string;
    onChange: (value: string) => void;
    variant?: IntakeVariant;
    className?: string;
}) {
    const type = questionType(question);
    const input = className ?? INPUT[variant];
    const radioName = useId();

    if (type === "radio") {
        return (
            <RadioOptions
                name={radioName}
                label={question.label}
                options={question.options ?? []}
                value={value}
                onChange={onChange}
                other={question.other}
                required={question.required}
                inputClassName={input}
            />
        );
    }

    if (type === "checkbox") {
        return (
            <label className="flex cursor-pointer items-start gap-2.5">
                <input
                    type="checkbox"
                    checked={value === "Yes"}
                    onChange={(e) => onChange(e.target.checked ? "Yes" : "")}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#373461]"
                />
                <span className="text-[13px] leading-snug text-[#0A1F1C]/75">
                    <span>{question.label}</span>
                    {question.required && <span className="text-[#B3401F]"> *</span>}
                </span>
            </label>
        );
    }

    if (type === "multiselect") {
        const { selected, other } = splitMulti(value);
        const toggle = (opt: string) =>
            onChange(joinMulti(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt], other));

        return (
            <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                    {(question.options ?? []).map((opt) => (
                        <label key={opt} className="flex cursor-pointer items-start gap-2 text-[13px] text-[#0A1F1C]/75">
                            <input
                                type="checkbox"
                                checked={selected.includes(opt)}
                                onChange={() => toggle(opt)}
                                className="mt-0.5 h-4 w-4 shrink-0 accent-[#373461]"
                            />
                            {opt}
                        </label>
                    ))}
                    {question.other && (
                        <label className="flex cursor-pointer items-start gap-2 text-[13px] text-[#0A1F1C]/75">
                            <input
                                type="checkbox"
                                checked={other !== null}
                                onChange={() => onChange(joinMulti(selected, other === null ? "" : null))}
                                className="mt-0.5 h-4 w-4 shrink-0 accent-[#373461]"
                            />
                            Other
                        </label>
                    )}
                </div>
                {question.other && other !== null && (
                    <input
                        type="text"
                        value={other}
                        onChange={(e) => onChange(joinMulti(selected, e.target.value))}
                        placeholder="Please specify"
                        className={input}
                    />
                )}
            </div>
        );
    }

    if (type === "select") {
        const options = question.options ?? [];
        const isOther = question.other && value !== "" && !options.includes(value);
        const selectValue = isOther || (question.other && value === "Other") ? "Other" : value;

        return (
            <div className="space-y-2">
                <select
                    value={selectValue}
                    onChange={(e) => onChange(e.target.value)}
                    className={input}
                >
                    <option value="">Select…</option>
                    {options.map((opt) => (
                        <option key={opt} value={opt}>
                            {opt}
                        </option>
                    ))}
                    {question.other && <option value="Other">Other</option>}
                </select>
                {question.other && selectValue === "Other" && (
                    <input
                        type="text"
                        value={isOther ? value : ""}
                        onChange={(e) => onChange(e.target.value || "Other")}
                        placeholder="Please specify"
                        className={input}
                    />
                )}
            </div>
        );
    }

    if (type === "group") {
        return <GroupField question={question} value={value} onChange={onChange} variant={variant} />;
    }

    return <SimpleInput type={type} value={value} onChange={onChange} className={input} placeholder={question.placeholder} />;
}

/**
 * A full list of questions: section headings, labels, required stars,
 * help text, show_if visibility. `renderOverride` lets a caller take over
 * one question (the wizard's hosting-plan cards) by returning a node.
 */
export function IntakeQuestionList({
    questions,
    answers,
    onChange,
    variant = "portal",
    renderOverride,
    hideSections = false,
}: {
    questions: IntakeQuestion[];
    answers: Record<string, string>;
    onChange: (key: string, value: string) => void;
    variant?: IntakeVariant;
    renderOverride?: (q: IntakeQuestion) => React.ReactNode | null;
    /** Step-by-step mode: the step header already shows the section title. */
    hideSections?: boolean;
}) {
    return (
        <>
            {questions
                .filter((q) => isQuestionVisible(q, answers))
                .map((q) => {
                    const type = questionType(q);
                    const override = renderOverride?.(q);

                    return (
                        <div key={q.key}>
                            {q.section && !hideSections && (
                                <p className="mb-2 mt-2 border-b border-[#0A1F1C]/8 pb-1 text-[12px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                                    {q.section}
                                </p>
                            )}
                            {type !== "checkbox" && (
                                <label className={LABEL[variant]}>
                                    <span>{q.label}</span>
                                    {q.required && <span className="text-[#B3401F]"> *</span>}
                                </label>
                            )}
                            {override ?? (
                                <IntakeField question={q} value={answers[q.key] ?? ""} onChange={(v) => onChange(q.key, v)} variant={variant} />
                            )}
                            {q.help && <p className="mt-1 text-[12px] text-[#0A1F1C]/45">{q.help}</p>}
                        </div>
                    );
                })}
        </>
    );
}