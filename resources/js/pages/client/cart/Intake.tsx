import { Head, useForm, usePage } from "@inertiajs/react";
import React, { useEffect, useRef } from "react";
import { CheckCircle2, CreditCard, Eye, FileUp, Loader2, Plus, Send, Sparkles, X } from "lucide-react";
import { route } from "@/lib/route";
import { formatNaira } from "@/lib/package-display";

/**
 * The "last step" of cart checkout — shown right after payment succeeds
 * (see PaystackPaymentController::returnRoute() and
 * CartController::intake()'s doc comment). Collects the same
 * per-service intake info the normal OrderWizard would have collected
 * before payment (Service.intake_questions / intake_required_documents
 * — identical schema), just moved to after payment since asking for
 * every cart item's intake up front doesn't fit a multi-item cart.
 *
 * When the cart's single item was a package (`package` prop non-null —
 * see CartController::intake()), also shows a proposed business
 * name/domain field ahead of the per-service cards, if that package's
 * service_type needs one. Plain text only, no live availability check
 * — see CartController::checkout()'s "PACKAGE VIA CART" doc comment
 * for why that's a deliberate trade-off for this path.
 *
 * Renders inside ClientLayout/AppLayout (see app.tsx's `client/`
 * prefix rule) — no page chrome of its own.
 */

interface IntakeQuestion {
    key: string;
    label: string;
    type: "text" | "textarea" | "select";
    options?: string[];
}

interface IntakeRequiredDocument {
    type: string;
    label: string;
    required: boolean;
}

interface OrderIntake {
    id: number;
    service_name: string;
    intake_questions: IntakeQuestion[];
    intake_required_documents: IntakeRequiredDocument[];
    answers: Record<string, string>;
    documents: { type: string; original_filename: string }[];
    /** Questions skipped here because they're already answered elsewhere on the page. */
    hidden_count?: number;
}

interface Addon {
    id: number;
    name: string;
    description: string | null;
    price: number;
    type: string | null;
    reason: string;
}

interface PackageIntakeInfo {
    name: string;
    needs_name: boolean;
    needs_domain: boolean;
    proposed_name: string | null;
    proposed_domain: string | null;
    domain_verified?: boolean;
    intake_questions?: IntakeQuestion[];
    intake_required_documents?: IntakeRequiredDocument[];
    answers?: Record<string, string>;
    documents?: { type: string; original_filename: string }[];
}

interface PackageDocumentEntry {
    type: string;
    description: string;
    file: File | null;
}

function QuestionField({
    question,
    value,
    onChange,
}: {
    question: IntakeQuestion;
    value: string;
    onChange: (value: string) => void;
}) {
    if (question.type === "textarea") {
        return (
            <textarea
                rows={3}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] outline-none focus:border-[#373461]"
            />
        );
    }
    if (question.type === "select") {
        return (
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] outline-none focus:border-[#373461]"
            >
                <option value="">Select…</option>
                {(question.options ?? []).map((opt) => (
                    <option key={opt} value={opt}>
                        {opt}
                    </option>
                ))}
            </select>
        );
    }
    return (
        <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] outline-none focus:border-[#373461]"
        />
    );
}

/**
 * Shown only when this Engagement is a package with a name/domain
 * requirement (see CartController::intake()'s 'package' prop / its
 * doc comment on why this is a plain text field rather than the
 * wizard's live CAC/domain-availability check).
 */
function PackageNameCard({
    pkg,
    proposedName,
    proposedDomain,
    answers,
    documents,
    onProposedNameChange,
    onProposedDomainChange,
    onAnswerChange,
    onDocumentChange,
    onDescriptionChange,
    onAddDocument,
    onRemoveDocument,
}: {
    pkg: PackageIntakeInfo;
    proposedName: string;
    proposedDomain: string;
    answers: Record<string, string>;
    documents: PackageDocumentEntry[];
    onProposedNameChange: (value: string) => void;
    onProposedDomainChange: (value: string) => void;
    onAnswerChange: (key: string, value: string) => void;
    onDocumentChange: (index: number, file: File | null) => void;
    onDescriptionChange: (index: number, description: string) => void;
    onAddDocument: () => void;
    onRemoveDocument: (index: number) => void;
}) {
    const questions = pkg.intake_questions ?? [];
    const requiredDocs = pkg.intake_required_documents ?? [];
    const uploadedTypes = new Set((pkg.documents ?? []).map((d) => d.type));
    const missingRequired = requiredDocs.filter(
        (d, i) => d.required && !uploadedTypes.has(d.type) && !documents[i]?.file
    ).length;

    return (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 sm:p-6">
            <h2 className="text-[16px] font-semibold text-[#0A1F1C]">{pkg.name}</h2>
            {(pkg.needs_name || pkg.needs_domain) && (
                <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    Our team will verify availability manually once your case is picked up.
                </p>
            )}
            <div className="mt-4 space-y-4">
                {pkg.needs_name && (
                    <div>
                        <label className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/60">Proposed business name</label>
                        <input
                            type="text"
                            value={proposedName}
                            onChange={(e) => onProposedNameChange(e.target.value)}
                            className="w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] outline-none focus:border-[#373461]"
                        />
                    </div>
                )}
                {pkg.needs_domain && (
                    <div>
                        <label className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/60">Proposed domain name</label>
                        <input
                            type="text"
                            value={proposedDomain}
                            onChange={(e) => onProposedDomainChange(e.target.value)}
                            placeholder="example.com"
                            className="w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] outline-none focus:border-[#373461]"
                        />
                        {pkg.domain_verified && proposedDomain === pkg.proposed_domain && (
                            <p className="mt-1 text-[12px] font-medium text-[#373461]">
                                ✓ Availability already checked before payment — no need to search again.
                            </p>
                        )}
                    </div>
                )}
                {questions.map((q) => (
                    <div key={q.key}>
                        <label className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/60">{q.label}</label>
                        <QuestionField question={q} value={answers[q.key] ?? ""} onChange={(val) => onAnswerChange(q.key, val)} />
                    </div>
                ))}
            </div>

            <div className="mt-5 space-y-3 border-t border-[#0A1F1C]/8 pt-4">
                <p className="text-[12.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">Documents</p>
                {documents.map((entry, i) => {
                    const slot = requiredDocs[i]; // first N entries are the required/optional slots, the rest are extras
                    const uploaded = slot ? uploadedTypes.has(slot.type) : false;
                    return (
                        <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-[#0A1F1C]/10 px-3.5 py-2.5">
                            <div className="min-w-0 flex-1">
                                {slot ? (
                                    <p className="truncate text-[13.5px] font-medium text-[#0A1F1C]">
                                        {slot.label}{" "}
                                        {slot.required ? (
                                            <span className="text-[#B3401F]">*</span>
                                        ) : (
                                            <span className="text-[#0A1F1C]/40">(optional)</span>
                                        )}
                                    </p>
                                ) : (
                                    <input
                                        type="text"
                                        value={entry.description}
                                        onChange={(e) => onDescriptionChange(i, e.target.value)}
                                        placeholder="What is this document? (e.g. Proof of address)"
                                        className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-1.5 text-[13px] outline-none focus:border-[#373461]"
                                    />
                                )}
                                {uploaded && (
                                    <p className="flex items-center gap-1 text-[12px] text-[#2F7A4D]">
                                        <CheckCircle2 size={12} /> Already uploaded
                                    </p>
                                )}
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                                <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#0A1F1C]/15 px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C] hover:bg-[#0A1F1C]/5">
                                    <FileUp size={13} />
                                    {entry.file ? entry.file.name.slice(0, 18) : uploaded ? "Replace" : "Upload"}
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        className="hidden"
                                        onChange={(e) => onDocumentChange(i, e.target.files?.[0] ?? null)}
                                    />
                                </label>
                                {!slot && (
                                    <button type="button" onClick={() => onRemoveDocument(i)} aria-label="Remove document" className="text-[#B3401F]">
                                        <X size={15} />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
                <button
                    type="button"
                    onClick={onAddDocument}
                    className="flex items-center gap-1 text-[13px] font-semibold text-[#373461] hover:underline"
                >
                    <Plus size={14} /> Add another document
                </button>
                {missingRequired > 0 && (
                    <p className="text-[12.5px] text-[#B3401F]">
                        {missingRequired === 1
                            ? "One required document hasn't been attached yet"
                            : `${missingRequired} required documents haven't been attached yet`}{" "}
                        — you can still upload it from your order page after submitting.
                    </p>
                )}
            </div>
        </div>
    );
}

function OrderIntakeCard({
    order,
    value,
    onAnswerChange,
    onDocumentChange,
}: {
    order: OrderIntake;
    value: { answers: Record<string, string>; documents: { type: string; file: File | null }[] };
    onAnswerChange: (key: string, val: string) => void;
    onDocumentChange: (index: number, file: File | null) => void;
}) {
    const alreadyUploadedTypes = new Set(order.documents.map((d) => d.type));

    return (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 sm:p-6">
            <h2 className="text-[16px] font-semibold text-[#0A1F1C]">{order.service_name}</h2>

            {order.intake_questions.length > 0 && (
                <div className="mt-4 space-y-4">
                    {order.intake_questions.map((q) => (
                        <div key={q.key}>
                            <label className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/60">{q.label}</label>
                            <QuestionField
                                question={q}
                                value={value.answers[q.key] ?? ""}
                                onChange={(val) => onAnswerChange(q.key, val)}
                            />
                        </div>
                    ))}
                </div>
            )}

            {order.intake_required_documents.length > 0 && (
                <div className="mt-5 space-y-3 border-t border-[#0A1F1C]/8 pt-4">
                    <p className="text-[12.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">Documents</p>
                    {order.intake_required_documents.map((doc, i) => {
                        const uploaded = alreadyUploadedTypes.has(doc.type);
                        return (
                            <div key={doc.type} className="flex items-center justify-between gap-3 rounded-xl border border-[#0A1F1C]/10 px-3.5 py-2.5">
                                <div className="min-w-0">
                                    <p className="truncate text-[13.5px] font-medium text-[#0A1F1C]">
                                        {doc.label} {doc.required && <span className="text-[#B3401F]">*</span>}
                                    </p>
                                    {uploaded && (
                                        <p className="flex items-center gap-1 text-[12px] text-[#2F7A4D]">
                                            <CheckCircle2 size={12} /> Already uploaded
                                        </p>
                                    )}
                                </div>
                                <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#0A1F1C]/15 px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C] hover:bg-[#0A1F1C]/5">
                                    <FileUp size={13} />
                                    {value.documents[i]?.file ? value.documents[i].file.name.slice(0, 18) : uploaded ? "Replace" : "Upload"}
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        className="hidden"
                                        onChange={(e) => onDocumentChange(i, e.target.files?.[0] ?? null)}
                                    />
                                </label>
                            </div>
                        );
                    })}
                </div>
            )}

            {order.intake_required_documents.some(
                (d, i) => d.required && !alreadyUploadedTypes.has(d.type) && !value.documents[i]?.file
            ) && (
                <p className="mt-3 text-[12.5px] text-[#B3401F]">
                    A required document hasn't been attached yet — you can still upload it from your order page after submitting.
                </p>
            )}

            {(order.hidden_count ?? 0) > 0 && (
                <p className="mt-3 text-[12px] text-[#0A1F1C]/45">
                    {order.hidden_count === 1
                        ? "1 question you've already answered above is filled in for you."
                        : `${order.hidden_count} questions you've already answered above are filled in for you.`}
                </p>
            )}

            {order.intake_questions.length === 0 && order.intake_required_documents.length === 0 && (
                <p className="mt-2 text-[13px] text-[#0A1F1C]/50">Nothing further needed for this one — our team will take it from here.</p>
            )}
        </div>
    );
}

/**
 * "Add to your order" — services that go with what was just bought (chosen
 * server-side, see App\Support\AddonSuggestions). Ticking some and
 * submitting saves the answers above and sends the client to pay for only
 * those; once paid they join this same order and are processed with it.
 */
function AddonsCard({
    addons,
    selected,
    onToggle,
}: {
    addons: Addon[];
    selected: number[];
    onToggle: (id: number) => void;
}) {
    return (
        <div className="rounded-2xl border border-[#373461]/20 bg-[#373461]/[0.03] p-5 sm:p-6">
            <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-[#373461]" />
                <h2 className="text-[16px] font-semibold text-[#0A1F1C]">Add to your order</h2>
            </div>
            <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                Services that go well with this order. They're added to it and handled together by the same team — pay for just these now.
            </p>
            <div className="mt-4 space-y-3">
                {addons.map((addon) => {
                    const checked = selected.includes(addon.id);
                    return (
                        <label
                            key={addon.id}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-white px-3.5 py-3 transition-colors ${
                                checked ? "border-[#373461] ring-1 ring-[#373461]/25" : "border-[#0A1F1C]/10 hover:border-[#373461]/40"
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggle(addon.id)}
                                className="mt-1 h-4 w-4 shrink-0 accent-[#373461]"
                            />
                            <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                    <p className="text-[14px] font-semibold text-[#0A1F1C]">{addon.name}</p>
                                    <p className="shrink-0 text-[14px] font-bold text-[#373461]">{formatNaira(addon.price)}</p>
                                </div>
                                {addon.description && (
                                    <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[#0A1F1C]/55">{addon.description}</p>
                                )}
                                <p className="mt-1 text-[11.5px] font-medium text-[#373461]">{addon.reason}</p>
                            </div>
                        </label>
                    );
                })}
            </div>
        </div>
    );
}

function buildOrderState(orders: OrderIntake[]) {
    return orders.map((o) => ({
        service_order_id: o.id,
        answers: { ...o.answers },
        documents: o.intake_required_documents.map((d) => ({ type: d.type, description: "", file: null as File | null })),
    }));
}

export default function CartIntake({
    engagement,
    package: pkg,
    orders,
    addons = [],
}: {
    engagement: { id: number; reference: string };
    package: PackageIntakeInfo | null;
    orders: OrderIntake[];
    addons?: Addon[];
}) {
    const pkgNeedsSomething = Boolean(
        pkg &&
            (pkg.needs_name ||
                pkg.needs_domain ||
                (pkg.intake_questions?.length ?? 0) > 0 ||
                (pkg.intake_required_documents?.length ?? 0) > 0)
    );
    const needsIntake = orders.filter((o) => o.intake_questions.length > 0 || o.intake_required_documents.length > 0);
    const nothingNeeded = needsIntake.length === 0 && !pkgNeedsSomething;

    const pageErrors = usePage().props.errors as Record<string, string> | undefined;

    const form = useForm({
        orders: buildOrderState(orders),
        addon_service_ids: [] as number[],
        proposed_name: pkg?.proposed_name ?? "",
        proposed_domain: pkg?.proposed_domain ?? "",
        // Package-level answers + documents (Engagement.answers / case-level
        // documents). The first N document entries are the package's own
        // slots; anything after is a client-added extra.
        answers: { ...(pkg?.answers ?? {}) } as Record<string, string>,
        documents: (pkg?.intake_required_documents ?? []).map((d) => ({
            type: d.type,
            description: "",
            file: null as File | null,
        })) as PackageDocumentEntry[],
    });

    function setPackageAnswer(key: string, value: string) {
        form.setData("answers", { ...form.data.answers, [key]: value });
    }

    function setPackageDocument(index: number, file: File | null) {
        const next = [...form.data.documents];
        next[index] = { ...next[index], file };
        form.setData("documents", next);
    }

    function setPackageDocumentDescription(index: number, description: string) {
        const next = [...form.data.documents];
        next[index] = { ...next[index], description };
        form.setData("documents", next);
    }

    function addPackageDocument() {
        form.setData("documents", [...form.data.documents, { type: "other", description: "", file: null }]);
    }

    function removePackageDocument(index: number) {
        form.setData(
            "documents",
            form.data.documents.filter((_, i) => i !== index)
        );
    }

    // The form was seeded from `orders` on mount; if the set of orders
    // changes while this page stays mounted, re-seed so every card has state.
    const orderIdsKey = orders.map((o) => o.id).join(",");
    const firstRun = useRef(true);
    useEffect(() => {
        if (firstRun.current) {
            firstRun.current = false;
            return;
        }
        form.setData((prev) => ({ ...prev, orders: buildOrderState(orders), addon_service_ids: [] }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderIdsKey]);

    const addonTotal = addons.filter((a) => form.data.addon_service_ids.includes(a.id)).reduce((sum, a) => sum + a.price, 0);
    const addonCount = form.data.addon_service_ids.length;

    function toggleAddon(id: number) {
        const current = form.data.addon_service_ids;
        form.setData("addon_service_ids", current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
    }

    function setAnswer(orderIndex: number, key: string, value: string) {
        const next = [...form.data.orders];
        next[orderIndex] = { ...next[orderIndex], answers: { ...next[orderIndex].answers, [key]: value } };
        form.setData("orders", next);
    }

    function setDocument(orderIndex: number, docIndex: number, file: File | null) {
        const next = [...form.data.orders];
        const docs = [...next[orderIndex].documents];
        docs[docIndex] = { ...docs[docIndex], file };
        next[orderIndex] = { ...next[orderIndex], documents: docs };
        form.setData("orders", next);
    }

    // Every validation error the server sent back (not just `payment`) —
    // before this, a failed rule on any other field (a bad file type, an
    // oversized upload, ...) left the page looking like it did nothing.
    const errorMessages = Array.from(
        new Set(
            Object.values({ ...(pageErrors ?? {}), ...form.errors })
                .filter((m): m is string => typeof m === "string" && m !== "")
        )
    );

    const MAX_FILE_BYTES = 10 * 1024 * 1024;

    function submit(e: React.FormEvent) {
        e.preventDefault();

        const files: File[] = [
            ...form.data.documents.map((d) => d.file),
            ...form.data.orders.flatMap((o) => o.documents.map((d) => d.file)),
        ].filter((f): f is File => f instanceof File);

        const tooBig = files.find((f) => f.size > MAX_FILE_BYTES);
        if (tooBig) {
            form.setError("documents", `"${tooBig.name}" is larger than 10 MB. Please upload a smaller file.`);
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }

        form.clearErrors();
        form.post(route("portal.cart.intake.store", engagement.id), {
            forceFormData: true,
            preserveScroll: false,
            onError: () => window.scrollTo({ top: 0, behavior: "smooth" }),
        });
    }

    return (
        <>
            <Head title="Finish your order - DAS Formation" />

            <div className="mb-2">
                <p className="text-[12.5px] font-semibold uppercase tracking-wide text-[#373461]">Payment confirmed</p>
                <h1 className="mt-1 text-[22px] font-semibold text-[#0A1F1C]">Just a few more details</h1>
                <p className="mt-1.5 text-[14px] text-[#0A1F1C]/60">
                    Thanks for your payment ({engagement.reference}). Fill in what's needed below so our team can get started.
                </p>
            </div>

            {errorMessages.length > 0 && (
                <div
                    role="alert"
                    className="mt-4 rounded-xl border border-[#B3401F]/25 bg-[#B3401F]/5 px-4 py-3 text-[13px] text-[#B3401F]"
                >
                    <p className="font-semibold">We couldn't submit your details:</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                        {errorMessages.map((m, i) => (
                            <li key={i}>{m}</li>
                        ))}
                    </ul>
                </div>
            )}

            <form onSubmit={submit} className="mt-6 space-y-5">
                {nothingNeeded && (
                    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 text-center">
                        <CheckCircle2 size={22} className="mx-auto text-[#2F7A4D]" />
                        <p className="mt-2 text-[14px] text-[#0A1F1C]/70">
                            Nothing further needed — our team already has what they need to get started.
                        </p>
                    </div>
                )}

                {pkgNeedsSomething && (
                    <PackageNameCard
                        pkg={pkg as PackageIntakeInfo}
                        proposedName={form.data.proposed_name}
                        proposedDomain={form.data.proposed_domain}
                        answers={form.data.answers}
                        documents={form.data.documents}
                        onProposedNameChange={(v) => form.setData("proposed_name", v)}
                        onProposedDomainChange={(v) => form.setData("proposed_domain", v)}
                        onAnswerChange={setPackageAnswer}
                        onDocumentChange={setPackageDocument}
                        onDescriptionChange={setPackageDocumentDescription}
                        onAddDocument={addPackageDocument}
                        onRemoveDocument={removePackageDocument}
                    />
                )}

                {!nothingNeeded &&
                    orders.map((order, i) => (
                        <OrderIntakeCard
                            key={order.id}
                            order={order}
                            value={form.data.orders[i] ?? { answers: {}, documents: [] }}
                            onAnswerChange={(key, val) => setAnswer(i, key, val)}
                            onDocumentChange={(docIndex, file) => setDocument(i, docIndex, file)}
                        />
                    ))}

                {addons.length > 0 && <AddonsCard addons={addons} selected={form.data.addon_service_ids} onToggle={toggleAddon} />}

                {nothingNeeded && addonCount === 0 ? (
                    <a
                        href={route("portal.services.index")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#373461] px-5 py-2.5 text-[14px] font-semibold text-white"
                    >
                        <Eye size={16} className="shrink-0" aria-hidden="true" />
                        View my orders
                    </a>
                ) : (
                    <div className="space-y-2">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-5 py-3 text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                        >
                            {form.processing ? (
                                <Loader2 size={15} className="animate-spin" />
                            ) : addonCount > 0 ? (
                                <CreditCard size={15} className="shrink-0" aria-hidden="true" />
                            ) : (
                                <Send size={15} className="shrink-0" aria-hidden="true" />
                            )}
                            {addonCount > 0
                                ? `${nothingNeeded ? "Pay" : "Save details & pay"} ${formatNaira(addonTotal)} for ${addonCount} extra${addonCount === 1 ? "" : "s"}`
                                : "Submit details"}
                        </button>
                        {addonCount > 0 && (
                            <p className="text-[12px] text-[#0A1F1C]/45">
                                {nothingNeeded ? "" : "Your answers are saved first. "}You'll come back to this page after paying to fill in anything the new
                                services need.
                            </p>
                        )}
                    </div>
                )}
            </form>
        </>
    );
}

CartIntake.layout = {
  breadcrumbs: [
    { title: "My orders", href: "/portal/services/orders" },
    { title: "Order details", href: "#" },
  ],
};