/**
 * Shared intake-question model used by every screen that renders a
 * service/package intake form (order wizard, post-payment cart intake,
 * the client order page, quote requests).
 *
 * Every answer is still a plain STRING — the backend (`answers.*` =>
 * nullable|string|max:5000), IntakeAnswers and the admin order pages all
 * keep working unchanged. Richer field types simply serialize to readable
 * text:
 *
 *   checkbox     "Yes" when ticked, "" otherwise
 *   radio        the chosen option's text (or the free text typed under "Other")
 *   multiselect  "Facebook, Instagram, Other: TikTok"
 *   group        "1) Name: Ada; Email: ada@x.com\n2) Name: ..."
 *   date         "2026-10-18"
 */

export type IntakeQuestionType =
    | "text"
    | "textarea"
    | "select"
    | "multiselect"
    | "radio"
    | "email"
    | "tel"
    | "url"
    | "date"
    | "time"
    | "number"
    | "checkbox"
    | "group";

/** Every value the schema's `type` may take — the admin validators use this list. */
export const INTAKE_QUESTION_TYPES: IntakeQuestionType[] = [
    "text",
    "textarea",
    "select",
    "multiselect",
    "radio",
    "email",
    "tel",
    "url",
    "date",
    "time",
    "number",
    "checkbox",
    "group",
];

/** Field types allowed inside one entry of a `group` question. */
export const INTAKE_GROUP_FIELD_TYPES = ["text", "textarea", "select", "radio", "email", "tel", "url", "date", "time", "number"] as const;

/** Types that only make sense with a non-empty `options` list. */
export const INTAKE_OPTION_TYPES: IntakeQuestionType[] = ["select", "multiselect", "radio"];

export interface IntakeGroupField {
    key: string;
    label: string;
    type?: (typeof INTAKE_GROUP_FIELD_TYPES)[number];
    options?: string[];
    required?: boolean;
}

export type IntakePrefill = "user.name" | "user.email" | "user.phone" | "proposed_name" | "proposed_domain";

export interface IntakeShowIf {
    /** key of the question this one depends on */
    key: string;
    equals?: string;
    in?: string[];
    not_in?: string[];
}

export interface IntakeQuestion {
    key: string;
    label: string;
    type?: IntakeQuestionType;
    options?: string[];
    required?: boolean;
    help?: string;
    placeholder?: string;
    /** select / multiselect / radio: add a free-text "Other" choice */
    other?: boolean;
    show_if?: IntakeShowIf;
    /** value to pre-fill (still editable) when the answer is empty */
    prefill?: IntakePrefill;
    /** group only: the fields of one repeatable entry */
    fields?: IntakeGroupField[];
    add_label?: string;
    min_entries?: number;
    max_entries?: number;
    /** heading shown above this question (starts a new section) */
    section?: string;
}

export interface PrefillContext {
    user?: { name?: string | null; email?: string | null; phone?: string | null } | null;
    proposedName?: string | null;
    proposedDomain?: string | null;
}

type Answers = Record<string, string | undefined>;

const OTHER_PREFIX = "Other: ";

export function questionType(q: { type?: string }): IntakeQuestionType {
    return (q.type as IntakeQuestionType) || "text";
}

/* ---------------------------------------------------------------- multi */

export function splitMulti(value: string | undefined): { selected: string[]; other: string | null } {
    const selected: string[] = [];
    let other: string | null = null;

    for (const raw of (value ?? "").split(",")) {
        const token = raw.trim();
        if (!token) continue;
        if (token === "Other" || token.startsWith(OTHER_PREFIX)) {
            other = token.startsWith(OTHER_PREFIX) ? token.slice(OTHER_PREFIX.length) : "";
            continue;
        }
        selected.push(token);
    }

    return { selected, other };
}

export function joinMulti(selected: string[], other: string | null): string {
    const parts = [...selected];
    if (other !== null) {
        const clean = other.replace(/,/g, ";").trim();
        parts.push(clean ? `${OTHER_PREFIX}${clean}` : "Other");
    }
    return parts.join(", ");
}

/* ---------------------------------------------------------------- group */

const clean = (v: string) => v.replace(/[\r\n]+/g, " ").replace(/;/g, ",").trim();

export function parseGroup(value: string | undefined, fields: IntakeGroupField[]): Record<string, string>[] {
    const entries: Record<string, string>[] = [];
    const byLabel = new Map(fields.map((f) => [f.label.toLowerCase(), f.key]));

    for (const line of (value ?? "").split("\n")) {
        const body = line.replace(/^\s*\d+\)\s*/, "").trim();
        if (!body) continue;

        const entry: Record<string, string> = {};
        for (const part of body.split("; ")) {
            const idx = part.indexOf(": ");
            if (idx < 0) continue;
            const key = byLabel.get(part.slice(0, idx).trim().toLowerCase());
            if (key) entry[key] = part.slice(idx + 2).trim();
        }
        entries.push(entry);
    }

    return entries;
}

export function serializeGroup(entries: Record<string, string>[], fields: IntakeGroupField[]): string {
    return entries
        .map((entry) =>
            fields
                .filter((f) => (entry[f.key] ?? "").trim() !== "")
                .map((f) => `${f.label}: ${clean(entry[f.key])}`)
                .join("; ")
        )
        .filter((line) => line !== "")
        .map((line, i) => `${i + 1}) ${line}`)
        .join("\n");
}

/* ----------------------------------------------------------- visibility */

export function isQuestionVisible(q: IntakeQuestion, answers: Answers): boolean {
    const rule = q.show_if;
    if (!rule) return true;

    const value = (answers[rule.key] ?? "").trim();
    const tokens = value.split(",").map((t) => t.trim()).filter(Boolean);
    const has = (candidate: string) => value === candidate || tokens.includes(candidate);

    if (rule.equals !== undefined) return has(rule.equals);
    if (rule.in) return rule.in.some(has);
    if (rule.not_in) return value !== "" && !rule.not_in.some(has);
    return true;
}

export function visibleQuestions(questions: IntakeQuestion[], answers: Answers): IntakeQuestion[] {
    return questions.filter((q) => isQuestionVisible(q, answers));
}

/** Drops answers belonging to questions that are currently hidden by show_if. */
export function dropHiddenAnswers<T extends Record<string, string>>(questions: IntakeQuestion[], answers: T): T {
    const next: Record<string, string> = { ...answers };
    for (const q of questions) {
        if (!isQuestionVisible(q, answers)) delete next[q.key];
    }
    return next as T;
}

/* ------------------------------------------------------------- required */

function groupMissing(q: IntakeQuestion, value: string | undefined): boolean {
    const fields = q.fields ?? [];
    const entries = parseGroup(value, fields);
    const min = Math.max(q.min_entries ?? (q.required ? 1 : 0), 0);
    if (entries.length < min) return true;

    return entries.some((entry) => fields.some((f) => f.required && !(entry[f.key] ?? "").trim()));
}

export function missingRequired(questions: IntakeQuestion[], answers: Answers): IntakeQuestion[] {
    return visibleQuestions(questions, answers).filter((q) => {
        const value = answers[q.key];
        const type = questionType(q);

        if (type === "group") return groupMissing(q, value);
        if (!q.required) return false;
        if (type === "checkbox") return value !== "Yes";
        return !(value ?? "").trim();
    });
}

/* ----------------------------------------------------------- validation */

/**
 * Shape check for a schema's `questions` list, used by the admin screens
 * so a typo is caught before saving rather than when a client opens the
 * form. Returns human-readable messages; an empty array means it is fine.
 * A missing `type` is allowed (the renderer treats it as "text").
 */
export function questionShapeErrors(questions: unknown[]): string[] {
    const errors: string[] = [];
    const seen = new Set<string>();
    const allTypes = INTAKE_QUESTION_TYPES.join(", ");

    const hasOptions = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((o) => typeof o === "string" && o.trim() !== "");

    questions.forEach((raw, i) => {
        const n = i + 1;
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            errors.push(`Question ${n} must be an object.`);
            return;
        }
        const q = raw as Record<string, any>;

        if (typeof q.key !== "string" || q.key.trim() === "") errors.push(`Question ${n} needs a "key".`);
        else if (seen.has(q.key)) errors.push(`Question ${n}: the key "${q.key}" is used more than once.`);
        else seen.add(q.key);

        if (typeof q.label !== "string" || q.label.trim() === "") errors.push(`Question ${n} needs a "label".`);

        const type = q.type ?? "text";
        if (!INTAKE_QUESTION_TYPES.includes(type)) {
            errors.push(`Question ${n}: "type" must be one of ${allTypes}.`);
            return;
        }

        if (INTAKE_OPTION_TYPES.includes(type) && !hasOptions(q.options)) {
            errors.push(`Question ${n}: a ${type} needs a non-empty "options" list of text values.`);
        }

        if (type === "group") {
            if (!Array.isArray(q.fields) || q.fields.length === 0) {
                errors.push(`Question ${n}: a group needs a non-empty "fields" list.`);
                return;
            }
            const fieldKeys = new Set<string>();
            q.fields.forEach((f: any, j: number) => {
                const fn = `Question ${n}, field ${j + 1}`;
                if (!f || typeof f !== "object") return errors.push(`${fn} must be an object.`);
                if (typeof f.key !== "string" || f.key.trim() === "") errors.push(`${fn} needs a "key".`);
                else if (fieldKeys.has(f.key)) errors.push(`${fn}: the key "${f.key}" is used more than once.`);
                else fieldKeys.add(f.key);
                if (typeof f.label !== "string" || f.label.trim() === "") errors.push(`${fn} needs a "label".`);
                const ft = f.type ?? "text";
                if (!(INTAKE_GROUP_FIELD_TYPES as readonly string[]).includes(ft))
                    errors.push(`${fn}: "type" must be one of ${INTAKE_GROUP_FIELD_TYPES.join(", ")}.`);
                else if ((ft === "select" || ft === "radio") && !hasOptions(f.options))
                    errors.push(`${fn}: a ${ft} needs a non-empty "options" list of text values.`);
            });
        }
    });

    return errors;
}

/* -------------------------------------------------------------- prefill */

/**
 * Fills EMPTY answers from the signed-in account and the name/domain the
 * search step already captured. Always editable afterwards. Keys in
 * `skip` (ones the client has already touched) are never refilled, so
 * clearing a pre-filled field sticks.
 */
export function applyPrefill<T extends Record<string, string>>(
    questions: IntakeQuestion[],
    answers: T,
    ctx: PrefillContext,
    skip?: Set<string>
): T {
    const source: Record<string, string | null | undefined> = {
        "user.name": ctx.user?.name,
        "user.email": ctx.user?.email,
        "user.phone": ctx.user?.phone,
        proposed_name: ctx.proposedName,
        proposed_domain: ctx.proposedDomain,
    };

    let next: Record<string, string> | null = null;
    for (const q of questions) {
        if (!q.prefill || skip?.has(q.key)) continue;
        if ((answers[q.key] ?? "").trim() !== "") continue;

        const value = (source[q.prefill] ?? "").toString().trim();
        if (!value) continue;

        next ??= { ...answers };
        next[q.key] = value;
    }

    return (next ?? answers) as T;
}

/* ------------------------------------------------------------- segments */

export interface IntakeSegment {
    /** The `section` heading that opened this segment (null for the first, untitled one). */
    title: string | null;
    questions: IntakeQuestion[];
}

/**
 * Splits the CURRENTLY VISIBLE questions into step-sized segments: a question
 * carrying a `section` starts a new segment, the rest join the segment before
 * it. Recomputed from the answers so conditional questions appear/disappear
 * without leaving empty steps.
 */
export function segmentQuestions(questions: IntakeQuestion[], answers: Answers): IntakeSegment[] {
    const segments: IntakeSegment[] = [];

    for (const q of visibleQuestions(questions, answers)) {
        const last = segments[segments.length - 1];
        if (!last || q.section) {
            segments.push({ title: q.section ?? null, questions: [q] });
        } else {
            last.questions.push(q);
        }
    }

    return segments;
}