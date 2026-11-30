import { useRef, useState } from "react";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";

type IntakeItem = { label: string; answer: string | null };
type RequiredDocument = { type: string; label: string; required: boolean };
type ClientDocument = { id: number; type: string; original_filename: string; status: string };

type JobDetail = {
  type: "engagement" | "service-order";
  type_label: string;
  reference?: string;
  client_name?: string | null;
  service_name?: string | null;
  intake: IntakeItem[];
  required_documents: RequiredDocument[];
  client_documents: ClientDocument[];
};

type JobFile = { id: number; title: string | null; original_filename: string; created_at: string };
type JobReport = { id: number; content: string; created_at: string };
type QuoteLine = { description: string; price: string };

type PaymentMethod = "bank_transfer" | "cash" | "cheque" | "mobile_money" | "other";
type ConfirmationStatus = "pending" | "confirmed" | "disputed";

type Payment = {
  id: number;
  reference: string;
  amount: string | number;
  method: PaymentMethod;
  transaction_ref: string | null;
  paid_at: string | null;
  note: string | null;
  has_receipt: boolean;
  receipt_original_name: string | null;
  confirmation_status: ConfirmationStatus;
  confirmation_notes: string | null;
  confirmed_at: string | null;
};

type Job = {
  id: number;
  status: "pending" | "in_progress" | "completed" | "on_hold";
  acceptance_status: "pending" | "accepted" | "declined";
  responded_at: string | null;
  decline_reason: string | null;
  due_at: string | null;
  scope_notes: string | null;
  progress_notes: string | null;
  quoted_amount: string | number | null;
  quote_notes: string | null;
  quote_lines: { description: string; price: string | number }[];
  quote_status: "draft" | "submitted" | "approved" | "returned";
  quote_review_notes: string | null;
  quote_reviewed_at: string | null;
  quoted_at: string | null;
  created_at: string;
  detail: JobDetail | null;
  files: JobFile[];
  reports: JobReport[];
  payments: Payment[];
  amount_paid: number;
};

const STATUS_LABEL: Record<Job["status"], string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  on_hold: "On hold",
};

const STATUS_COLOR: Record<Job["status"], string> = {
  pending: "bg-[#0A1F1C]/8 text-[#0A1F1C]/60",
  in_progress: "bg-blue-500/10 text-blue-600",
  completed: "bg-[#373461]/10 text-[#373461]",
  on_hold: "bg-[#B3401F]/10 text-[#B3401F]",
};

const QUOTE_STATUS_LABEL: Record<Job["quote_status"], string> = {
  draft: "Not submitted",
  submitted: "Awaiting review",
  approved: "Approved",
  returned: "Returned — needs changes",
};

const QUOTE_STATUS_COLOR: Record<Job["quote_status"], string> = {
  draft: "bg-[#0A1F1C]/8 text-[#0A1F1C]/60",
  submitted: "bg-[#C9A227]/10 text-[#8a6d16]",
  approved: "bg-[#373461]/10 text-[#373461]",
  returned: "bg-[#B3401F]/10 text-[#B3401F]",
};

const METHOD_LABEL: Record<PaymentMethod, string> = {
  bank_transfer: "Bank transfer",
  cash: "Cash",
  cheque: "Cheque",
  mobile_money: "Mobile money",
  other: "Other",
};

const CONFIRMATION_LABEL: Record<ConfirmationStatus, string> = {
  pending: "Please confirm",
  confirmed: "You confirmed this",
  disputed: "You raised an issue",
};

const CONFIRMATION_COLOR: Record<ConfirmationStatus, string> = {
  pending: "bg-[#C9A227]/10 text-[#8a6d16]",
  confirmed: "bg-[#0B6E4F]/10 text-[#0B6E4F]",
  disputed: "bg-[#B3401F]/10 text-[#B3401F]",
};

function money(value: string | number | null | undefined) {
  if (value == null) return "—";
  return `₦${Number(value).toLocaleString()}`;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
      <div className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C]">{title}</div>
      {children}
    </div>
  );
}

export default function VendorJobShow({ job }: { job: Job }) {
  const detail = job.detail;

  const [notesDraft, setNotesDraft] = useState(job.progress_notes ?? "");

  const uploadForm = useForm<{ title: string; file: File | null }>({ title: "", file: null });
  const fileInputRef = useRef<HTMLInputElement>(null);
  // The server refuses uploads until the assignment is accepted (and after it is
  // declined) — say so up front instead of leaving a button that silently fails.
  const workLocked = job.acceptance_status === "pending" || job.acceptance_status === "declined";
  const uploadLocked = workLocked;
  const UPLOAD_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "zip"];
  const UPLOAD_MAX_MB = 20;

  function clearFileInput() {
    // The input is uncontrolled: resetting form state alone leaves the old
    // filename showing, and re-picking that same file would not fire onChange.
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function chooseFile(file: File | null) {
    uploadForm.clearErrors("file");
    if (!file) {
      uploadForm.setData("file", null);
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!UPLOAD_EXTENSIONS.includes(ext)) {
      uploadForm.setData("file", null);
      uploadForm.setError("file", `That file type isn't allowed. Use: ${UPLOAD_EXTENSIONS.join(", ")}.`);
      clearFileInput();
      return;
    }
    if (file.size > UPLOAD_MAX_MB * 1024 * 1024) {
      uploadForm.setData("file", null);
      uploadForm.setError("file", `That file is larger than ${UPLOAD_MAX_MB} MB.`);
      clearFileInput();
      return;
    }
    uploadForm.setData("file", file);
  }
  const reportForm = useForm({ content: "" });
  const quoteForm = useForm<{ lines: QuoteLine[]; quote_notes: string }>({
    lines:
      job.quote_lines && job.quote_lines.length > 0
        ? job.quote_lines.map((l) => ({ description: l.description, price: String(l.price) }))
        : [{ description: "", price: "" }],
    quote_notes: job.quote_notes ?? "",
  });

  const respondForm = useForm({ response: "accepted", decline_reason: "" });
  const [declining, setDeclining] = useState(false);

  function respond(response: "accepted" | "declined") {
    respondForm.transform((d) => ({ ...d, response }));
    respondForm.patch(route("admin.vendor.jobs.respond", job.id), { preserveScroll: true });
  }

  const quoteLocked = job.quote_status === "approved";
  const quoteTotal = quoteForm.data.lines.reduce((sum, l) => sum + (parseFloat(l.price) || 0), 0);

  function addQuoteLine() {
    quoteForm.setData("lines", [...quoteForm.data.lines, { description: "", price: "" }]);
  }

  function removeQuoteLine(index: number) {
    quoteForm.setData("lines", quoteForm.data.lines.filter((_, i) => i !== index));
  }

  function updateQuoteLine(index: number, field: keyof QuoteLine, value: string) {
    quoteForm.setData(
      "lines",
      quoteForm.data.lines.map((l, i) => (i === index ? { ...l, [field]: value } : l))
    );
  }

  function updateStatus(status: Job["status"]) {
    router.patch(
      route("admin.vendor.jobs.update-progress", job.id),
      { status, progress_notes: notesDraft },
      { preserveScroll: true }
    );
  }

  function submitFile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    uploadForm.post(route("admin.vendor.jobs.files.store", job.id), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        uploadForm.reset();
        clearFileInput();
      },
    });
  }

  function submitReport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    reportForm.post(route("admin.vendor.jobs.reports.store", job.id), {
      preserveScroll: true,
      onSuccess: () => reportForm.reset(),
    });
  }

  function submitQuote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    quoteForm.patch(route("admin.vendor.jobs.quote", job.id), { preserveScroll: true });
  }

  /**
   * Acknowledge a payment admin recorded against this invoice — the
   * half of the loop that tells them the money actually landed. See
   * Admin\VendorPaymentController::confirm/dispute.
   */
  function confirmPayment(paymentId: number) {
    router.patch(route("admin.vendor-payments.confirm", paymentId), {}, { preserveScroll: true });
  }

  function disputePayment(paymentId: number) {
    const confirmation_notes = window.prompt(
      "What's wrong with this payment? (e.g. the money hasn't arrived, or the amount is short)"
    );
    if (!confirmation_notes) return;
    router.patch(
      route("admin.vendor-payments.dispute", paymentId),
      { confirmation_notes },
      { preserveScroll: true }
    );
  }

  return (
    <>
      <Head title={detail?.reference ?? `Job #${job.id}`} />

      <div className="mb-3">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{detail?.reference ?? `Job #${job.id}`}</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Job details and progress tracking.</p>
      </div>

      <Link href={route("admin.vendor.jobs.index")} className="mb-3 inline-block text-[12.5px] font-semibold text-[#373461] hover:underline">
        ← Back to My Jobs
      </Link>

      {job.acceptance_status === "pending" && (
        <div className="mb-5 rounded-2xl border-2 border-[#C9A227] bg-[#FBF3E1] p-4 text-[#8A6D1D] shadow-sm md:p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#B3401F]">Action required</div>
          <div className="mt-0.5 text-[15px] font-semibold md:text-[16px]">Accept or decline this job</div>
          <p className="mt-1 text-[12.5px] md:text-[13px]">
            Check the scope{job.due_at ? " and delivery date" : ""} below, then choose <strong>Accept job</strong> if you can do it, or{" "}
            <strong>Decline job</strong> if you can't. Status updates, files, reports and your invoice stay locked until you accept.
          </p>
          <dl className="mt-2 space-y-1 text-[13px]">
            <div>
              <dt className="inline font-semibold">Delivery date: </dt>
              <dd className="inline">{job.due_at ? new Date(job.due_at).toLocaleDateString() : "Not set — agree it with admin"}</dd>
            </div>
            {job.scope_notes && (
              <div>
                <dt className="inline font-semibold">Scope: </dt>
                <dd className="inline whitespace-pre-line">{job.scope_notes}</dd>
              </div>
            )}
          </dl>
          {declining ? (
            <div className="mt-3">
              <textarea
                rows={3}
                placeholder="Why can't you take this on?"
                value={respondForm.data.decline_reason}
                onChange={(e) => respondForm.setData("decline_reason", e.target.value)}
                className="w-full rounded-lg border border-[#0A1F1C]/15 bg-white px-3 py-2 text-[13px] text-[#0A1F1C]"
              />
              {respondForm.errors.decline_reason && (
                <p className="text-[12px] text-[#B3401F]">{respondForm.errors.decline_reason}</p>
              )}
              <div className="mt-2 flex gap-2">
                <button
                  disabled={respondForm.processing || !respondForm.data.decline_reason.trim()}
                  onClick={() => respond("declined")}
                  className="rounded-lg bg-[#B3401F] px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
                >
                  Confirm decline
                </button>
                <button onClick={() => setDeclining(false)} className="text-[12.5px] font-semibold">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                disabled={respondForm.processing}
                onClick={() => respond("accepted")}
                className="rounded-lg bg-[#0B6E4F] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {respondForm.processing ? "Saving…" : "Accept job"}
              </button>
              <button
                disabled={respondForm.processing}
                onClick={() => setDeclining(true)}
                className="rounded-lg border border-[#B3401F] bg-white px-4 py-2 text-[13px] font-semibold text-[#B3401F] disabled:opacity-50"
              >
                Decline job
              </button>
            </div>
          )}
        </div>
      )}
      {job.acceptance_status === "declined" && (
        <div className="mb-5 rounded-2xl bg-[#B3401F]/5 p-4 text-[13px] text-[#B3401F]">
          You declined this assignment{job.decline_reason ? `: ${job.decline_reason}` : "."}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wide text-[#0A1F1C]/40 md:text-[13px]">
            {detail?.type_label ?? "Job"}
          </div>
          <div className="text-[18px] font-semibold text-[#0A1F1C]">{detail?.reference ?? `Job #${job.id}`}</div>
          <div className="text-[13px] text-[#0A1F1C]/50">
            {[detail?.client_name, detail?.service_name].filter(Boolean).join(" · ") || "—"}
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 text-[12px] font-medium ${STATUS_COLOR[job.status]}`}>
          {STATUS_LABEL[job.status]}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-2">
        {/* What the client asked for */}
        <SectionCard title="Client Response">
          {!detail || detail.intake.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">No intake questions on file for this order.</p>
          ) : (
            <dl className="space-y-2.5">
              {detail.intake.map((item, i) => (
                <div key={i}>
                  <dt className="text-[12px] font-medium text-[#0A1F1C]/50">{item.label}</dt>
                  <dd className="whitespace-pre-line break-words text-[13.5px] text-[#0A1F1C]">{item.answer || "—"}</dd>
                </div>
              ))}
            </dl>
          )}
        </SectionCard>

        {/* Documents the client was asked for / provided */}
        <SectionCard title="Documents provided by the client">
          {!detail || detail.required_documents.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">No specific documents were required for this order.</p>
          ) : (
            <ul className="space-y-2">
              {detail.required_documents.map((req) => {
                const match = detail.client_documents.find((d) => d.type === req.type);
                return (
                  <li key={req.type} className="flex items-center justify-between gap-2 text-[13px] md:text-[13.5px]">
                    <span className="min-w-0 break-words text-[#0A1F1C]/80">
                      {req.label}
                      {req.required && <span className="text-[#B3401F]"> *</span>}
                    </span>
                    {match ? (
                      <a
                        href={route("admin.vendor.jobs.client-documents.show", [job.id, match.id])}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#373461] hover:underline"
                      >
                        View
                      </a>
                    ) : (
                      <span className="text-[#0A1F1C]/35">Not provided</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Progress */}
      <div className="mt-4">
        <SectionCard title="Update progress">
          <textarea
            placeholder="Progress note (optional)"
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            className="w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
            rows={2}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {(Object.keys(STATUS_LABEL) as Job["status"][]).map((status) => (
              <button
                key={status}
                onClick={() => updateStatus(status)}
                disabled={workLocked || job.status === status}
                className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium ${
                  job.status === status
                    ? "cursor-default bg-[#0A1F1C]/5 text-[#0A1F1C]/30"
                    : "bg-[#0A1F1C]/[0.04] text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/8"
                }`}
              >
                Mark {STATUS_LABEL[status]}
              </button>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-2">
        {/* Deliverable files */}
        <SectionCard title="Upload files">
          {uploadLocked && (
            <p className="mb-2 rounded-lg bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
              {job.acceptance_status === "declined"
                ? "You declined this assignment, so files can't be uploaded."
                : "Accept this assignment (see the banner above) to start uploading files."}
            </p>
          )}
          <form onSubmit={submitFile} className="space-y-2">
            <input
              type="text"
              placeholder="File label (optional) — e.g. Signed survey report"
              value={uploadForm.data.title}
              onChange={(e) => uploadForm.setData("title", e.target.value)}
              disabled={uploadLocked}
              className="w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] disabled:opacity-50 md:px-3 md:py-2 md:text-[13.5px]"
            />
            {uploadForm.errors.title && <p className="text-[12px] text-[#B3401F]">{uploadForm.errors.title}</p>}
            <input
              ref={fileInputRef}
              type="file"
              accept={UPLOAD_EXTENSIONS.map((x) => `.${x}`).join(",")}
              onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
              disabled={uploadLocked}
              className="w-full text-[13px] disabled:opacity-50"
            />
            <p className="text-[11.5px] text-[#0A1F1C]/45">
              PDF, Word, Excel, JPG, PNG or ZIP — up to {UPLOAD_MAX_MB} MB.
            </p>
            {uploadForm.errors.file && <p className="text-[12px] text-[#B3401F]">{uploadForm.errors.file}</p>}
            <button
              type="submit"
              disabled={uploadLocked || uploadForm.processing || !uploadForm.data.file}
              className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
            >
              {uploadForm.processing ? "Uploading…" : "Upload"}
            </button>
          </form>

          {job.files.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-[#0A1F1C]/8 pt-3">
              {job.files.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="min-w-0 break-all text-[#0A1F1C]/80">{f.title || f.original_filename}</span>
                  <a
                    href={route("admin.vendor.jobs.files.show", [job.id, f.id])}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#373461] hover:underline"
                  >
                    View
                  </a>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Reports */}
        <SectionCard title="Submit a report">
          <form onSubmit={submitReport} className="space-y-2">
            <textarea
              placeholder="Write a progress or completion report…"
              value={reportForm.data.content}
              onChange={(e) => reportForm.setData("content", e.target.value)}
              className="w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
              rows={3}
            />
            <button
              disabled={workLocked || reportForm.processing || !reportForm.data.content.trim()}
              className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
            >
              {reportForm.processing ? "Submitting…" : "Submit report"}
            </button>
          </form>

          {job.reports.length > 0 && (
            <ul className="mt-4 space-y-3 border-t border-[#0A1F1C]/8 pt-3">
              {job.reports.map((r) => (
                <li key={r.id} className="text-[13px]">
                  <div className="text-[11px] text-[#0A1F1C]/40">{formatDate(r.created_at)}</div>
                  <p className="whitespace-pre-wrap text-[#0A1F1C]/80">{r.content}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Invoice / quote */}
      <div className="mt-4">
        <SectionCard title="Invoice">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium ${QUOTE_STATUS_COLOR[job.quote_status]}`}>
              {QUOTE_STATUS_LABEL[job.quote_status]}
            </span>
            {job.quote_reviewed_at && (
              <span className="text-[11.5px] text-[#0A1F1C]/40">Reviewed {formatDate(job.quote_reviewed_at)}</span>
            )}
          </div>

          {job.quote_status === "returned" && job.quote_review_notes && (
            <div className="mb-3 rounded-lg border border-[#B3401F]/20 bg-[#B3401F]/5 p-3 text-[13px] text-[#B3401F]">
              <div className="mb-0.5 font-semibold">Sent back for changes</div>
              {job.quote_review_notes}
            </div>
          )}

          {quoteLocked ? (
            <p className="text-[13px] text-[#0A1F1C]/50">
              This invoice has been approved and can no longer be edited.
            </p>
          ) : (
            <form onSubmit={submitQuote} className="space-y-3">
              <div className="space-y-2">
                {quoteForm.data.lines.map((line, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Description"
                      value={line.description}
                      onChange={(e) => updateQuoteLine(i, "description", e.target.value)}
                      className="flex-1 rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Price (₦)"
                      value={line.price}
                      onChange={(e) => updateQuoteLine(i, "price", e.target.value)}
                      className="w-36 rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
                    />
                    <button
                      type="button"
                      onClick={() => removeQuoteLine(i)}
                      disabled={quoteForm.data.lines.length === 1}
                      title="Remove line"
                      className="px-2 text-[13px] text-[#B3401F]/70 hover:text-[#B3401F] disabled:opacity-30"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addQuoteLine}
                className="text-[12.5px] font-semibold text-[#373461] hover:underline"
              >
                + Add line
              </button>

              <div className="flex items-center justify-between border-t border-[#0A1F1C]/8 pt-3">
                <span className="text-[13px] font-medium text-[#0A1F1C]/60">Total</span>
                <span className="text-[16px] font-semibold text-[#0A1F1C]">₦{quoteTotal.toLocaleString()}</span>
              </div>

              <input
                type="text"
                placeholder="Notes (optional)"
                value={quoteForm.data.quote_notes}
                onChange={(e) => quoteForm.setData("quote_notes", e.target.value)}
                className="w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
              />

              <button
                disabled={workLocked || quoteForm.processing || quoteForm.data.lines.every((l) => !l.description || !l.price)}
                className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px] disabled:opacity-50"
              >
                {quoteForm.processing ? "Submitting…" : job.quoted_at ? "Resubmit invoice" : "Submit invoice"}
              </button>
            </form>
          )}

          {job.quoted_at && (
            <p className="mt-3 text-[12px] text-[#0A1F1C]/40">
              Last submitted {formatDate(job.quoted_at)}.
            </p>
          )}
        </SectionCard>
      </div>

      {/* Payments — what the admin team has paid against this invoice,
          with the payment certificate/receipt to open and a confirm /
          raise-an-issue action per payment. Only appears once there's
          something to show; nothing to do here until admin pays. */}
      {job.payments.length > 0 && (
        <div className="mt-4">
          <SectionCard title="Payments">
            <div className="mb-3 text-[13px] text-[#0A1F1C]/60">
              Paid so far: <span className="font-semibold text-[#0A1F1C]">{money(job.amount_paid)}</span>
              {job.quoted_amount != null && <> of {money(job.quoted_amount)} invoiced</>}
            </div>

            <ul className="space-y-3">
              {job.payments.map((p) => (
                <li key={p.id} className="rounded-xl border border-[#0A1F1C]/8 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[14px] font-semibold text-[#0A1F1C]">{money(p.amount)}</div>
                      <div className="text-[11.5px] text-[#0A1F1C]/40">
                        {[p.reference, METHOD_LABEL[p.method], formatDate(p.paid_at), p.transaction_ref]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium ${
                        CONFIRMATION_COLOR[p.confirmation_status]
                      }`}
                    >
                      {CONFIRMATION_LABEL[p.confirmation_status]}
                    </span>
                  </div>

                  {p.note && <p className="mt-2 text-[12.5px] text-[#0A1F1C]/70">{p.note}</p>}

                  {p.confirmation_status === "disputed" && p.confirmation_notes && (
                    <p className="mt-2 text-[12.5px] text-[#B3401F]">You said: {p.confirmation_notes}</p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {p.has_receipt ? (
                      <a
                        href={route("admin.vendor-payments.receipt", p.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-[#373461]/25 px-3 py-1.5 text-[12.5px] font-semibold text-[#373461] hover:bg-[#373461]/5"
                      >
                        View {p.receipt_original_name ? "receipt" : "payment certificate"}
                      </a>
                    ) : (
                      <span className="text-[12px] text-[#0A1F1C]/35">No receipt attached yet</span>
                    )}

                    {p.confirmation_status !== "confirmed" && (
                      <button
                        onClick={() => confirmPayment(p.id)}
                        className="rounded-lg bg-[#0B6E4F] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                      >
                        Confirm I received this
                      </button>
                    )}

                    {p.confirmation_status !== "disputed" && (
                      <button
                        onClick={() => disputePayment(p.id)}
                        className="rounded-lg border border-[#B3401F]/30 px-2.5 py-1 text-[12px] md:px-3 md:py-1.5 md:text-[12.5px] font-semibold text-[#B3401F]"
                      >
                        Raise an issue
                      </button>
                    )}
                  </div>

                  {p.confirmed_at && (
                    <p className="mt-2 text-[11.5px] text-[#0A1F1C]/40">Confirmed {formatDate(p.confirmed_at)}.</p>
                  )}
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}
    </>
  );
}

VendorJobShow.layout = {
  breadcrumbs: [
    { title: "My jobs", href: "/admin/my-jobs" },
    { title: "Job details", href: "#" },
  ],
};
