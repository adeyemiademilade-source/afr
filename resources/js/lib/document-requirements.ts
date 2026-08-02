// PLACEHOLDER — not backed by any real data field. Package/Service have
// no confirmed `required_documents` column anywhere in what's been
// shared so far. This keyword-matches on the package label as a stopgap
// so DocumentUploader has something to render; replace with a real
// lookup the moment Package's actual columns are confirmed.

export interface RequiredDocument {
    type: string;
    label: string;
}

const BASE_DOCS: RequiredDocument[] = [
    { type: 'means_of_id', label: 'Means of identification' },
    { type: 'passport_photo', label: 'Passport photograph' },
];

const TYPE_SPECIFIC: { match: RegExp; docs: RequiredDocument[] }[] = [
    {
        match: /ltd|limited|plc|llp/i,
        docs: [
            { type: 'moa', label: 'Memorandum & Articles of Association' },
            { type: 'director_details', label: 'Directors\' details' },
        ],
    },
    {
        match: /ngo|trustee/i,
        docs: [
            { type: 'constitution', label: 'Constitution / governing document' },
            { type: 'trustee_details', label: "Trustees' details" },
        ],
    },
    {
        match: /business name/i,
        docs: [{ type: 'proprietor_details', label: "Proprietor's details" }],
    },
];

const ALL_DOCS: RequiredDocument[] = [
    ...BASE_DOCS,
    ...TYPE_SPECIFIC.flatMap((entry) => entry.docs),
];

const TYPE_LABELS: Record<string, string> = Object.fromEntries(
    ALL_DOCS.map((doc) => [doc.type, doc.label])
);

/**
 * Shared by admin/documents/Index.tsx and the client DocumentUploader so
 * both show the same human-readable name instead of a raw slug.
 *
 * NOTE: admin's manual-upload form lets staff type any free-text string
 * into `type` (it's a plain text input, not a select) — so this can't
 * assume every value is one of the known slugs above. Anything not in
 * the map falls back to a humanized version of whatever was typed
 * (underscores → spaces, capitalized) rather than showing it raw.
 */
export function documentTypeLabel(type: string): string {
    if (TYPE_LABELS[type]) return TYPE_LABELS[type];

    return type
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getRequiredDocuments(label: string): RequiredDocument[] {
    const extra = TYPE_SPECIFIC.find((entry) => entry.match.test(label))?.docs ?? [];
    return [...BASE_DOCS, ...extra];
}