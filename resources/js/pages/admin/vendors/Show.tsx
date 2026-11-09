import { useState } from "react";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import ResponsiveTable from "@/components/responsive-table";

type VerificationStatus = "pending" | "under_review" | "active" | "suspended" | "rejected";

type Vendor = {
  id: number;
  user: { id: number; name: string; email: string } | null;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  registration_number: string | null;
  service_coverage: string | null;
  qualifications: string | null;
  category: string | null;
  service_type: string | null;
  payment_term: string | null;
  bank_name: string | null;
  account_name: string | null;
  account_number: string | null;
  bank_details_updated_at: string | null;
  notes: string | null;
  document_path: string | null;
  document_original_name: string | null;
  is_active: boolean;
  verification_status: VerificationStatus;
  verification_notes: string | null;
  verified_at: string | null;
  verified_by: { id: number; name: string } | null;
  created_at: string | null;
};

type QuoteLine = { description: string; price: number | string };

type PaymentMethod = "bank_transfer" | "cash" | "cheque" | "mobile_money" | "other";
type ConfirmationStatus = "pending" | "confirmed" | "disputed";

type VendorPayment = {
  id: number;
  reference: string;
  amount: number | string;
  method: PaymentMethod;
  transaction_ref: string | null;
  paid_at: string | null;
  note: string | null;
  paid_by_name: string | null;
  has_receipt: boolean;
  receipt_original_name: string | null;
  confirmation_status: ConfirmationStatus;
  confirmation_notes: string | null;
  confirmed_at: string | null;
};

type Job = {
  id: number;
  status: "pending" | "in_progress" | "completed" | "on_hold";
  type_label: string;
  reference: string | null;
  client_name: string | null;
  service_name: string | null;
  quoted_amount: number | string | null;
  quote_status: "draft" | "submitted" | "approved" | "returned";
  quote_notes: string | null;
  quote_lines: QuoteLine[];
  quote_review_notes: string | null;
  quoted_at: string | null;
  quote_reviewed_at: string | null;
  created_at: string;
  completed_at: string | null;
  payments: VendorPayment[];
  amount_paid: number;
  outstanding: number;
};

type Stats = {
  jobs_assigned: number;
  jobs_completed: number;
  invoices_pending_review: number;
  total_approved: number | string;
  total_disbursed: number | string;
  outstanding: number | string;
  payments_awaiting_confirmation: number;
  payments_disputed: number;
};

const STATUS_LABEL: Record<Job["status"], string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  on_hold: "On hold",
};

const STATUS_TONE: Record<Job["status"], string> = {
  pending: "gray",
  in_progress: "blue",
  completed: "green",
  on_hold: "red",
};

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  pending: "Pending",
  under_review: "Under review",
  active: "Active",
  suspended: "Suspended",
  rejected: "Changes requested",
};

const VERIFICATION_TONE: Record<VerificationStatus, string> = {
  pending: "gold",
  under_review: "gold",
  active: "green",
  suspended: "red",
  rejected: "red",
};

type OnboardingStep = { key: string; label: string; state: "done" | "current" | "todo" };

type Onboarding = {
  steps: OnboardingStep[];
  blockers: string[];
  can: {
    start_review: boolean;
    approve_screening: boolean;
    request_changes: boolean;
    activate: boolean;
    suspend: boolean;
    reinstate: boolean;
    map_services: boolean;
  };
  screening: { passed_at: string | null; by: string | null };
  agreement: { accepted_at: string | null; version: string | null; outdated: boolean };
  suspension: { at: string | null; reason: string | null };
  service_types: { id: number; name: string; state: "requested" | "approved" | null }[];
  documents: { id: number; name: string; size_bytes: number | null; uploaded_at: string }[];
};

const QUOTE_STATUS_LABEL: Record<string, string> = {
  draft: "No invoice yet",
  submitted: "Awaiting review",
  approved: "Approved",
  returned: "Returned to vendor",
};

const QUOTE_STATUS_TONE: Record<string, string> = {
  draft: "gray",
  submitted: "gold",
  approved: "green",
  returned: "red",
};

const METHOD_LABEL: Record<PaymentMethod, string> = {
  bank_transfer: "Bank transfer",
  cash: "Cash",
  cheque: "Cheque",
  mobile_money: "Mobile money",
  other: "Other",
};

const CONFIRMATION_LABEL: Record<ConfirmationStatus, string> = {
  pending: "Awaiting vendor confirmation",
  confirmed: "Confirmed by vendor",
  disputed: "Disputed by vendor",
};

const CONFIRMATION_TONE: Record<ConfirmationStatus, string> = {
  pending: "gold",
  confirmed: "green",
  disputed: "red",
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function money(value: number | string | null | undefined) {
  if (value == null) return "—";
  return `₦${Number(value).toLocaleString()}`;
}

function statCard(label: string, value: string | number, accent?: string) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:px-4 md:py-3.5">
      <div className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</div>
      <div className="mt-0.5 truncate text-lg font-semibold md:mt-1 md:text-[22px]" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className="mt-0.5 text-[13px] text-[#0A1F1C] md:mt-1 md:text-[14px]">{children ?? "—"}</div>
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
      <div className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C]">{title}</div>
      {children}
    </div>
  );
}

/**
 * One vendor invoice, with everything admin can do about it: review it
 * (approve / send back), pay it — in full or in parts — and attach the
 * payment certificate/receipt the vendor then confirms from their own
 * job page. Its own component rather than inline in the map so each
 * card can hold its own form state (hooks can't live in a loop).
 */
function InvoiceCard({ job, vendor }: { job: Job; vendor: Vendor }) {
  const [payingOpen, setPayingOpen] = useState(false);

  const payForm = useForm<{
    amount: string;
    method: PaymentMethod;
    transaction_ref: string;
    paid_at: string;
    note: string;
    receipt: File | null;
  }>({
    // Prefilled with whatever is still owed, which is the common case —
    // admin can lower it for a part-payment.
    amount: job.outstanding > 0 ? String(job.outstanding) : "",
    method: "bank_transfer",
    transaction_ref: "",
    paid_at: new Date().toISOString().slice(0, 10),
    note: "",
    receipt: null,
  });

  const receiptForm = useForm<{ receipt: File | null }>({ receipt: null });
  const [receiptTargetId, setReceiptTargetId] = useState<number | null>(null);

  function approveInvoice() {
    router.patch(route("admin.job-assignments.quote.approve", job.id), {}, { preserveScroll: true });
  }

  function returnInvoice() {
    const quote_review_notes = window.prompt("What should the vendor fix before resubmitting this invoice?");
    if (!quote_review_notes) return;
    router.patch(
      route("admin.job-assignments.quote.return", job.id),
      { quote_review_notes },
      { preserveScroll: true }
    );
  }

  function submitPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    payForm.post(route("admin.vendor-payments.store", job.id), {
      forceFormData: true, // the receipt is a File
      preserveScroll: true,
      onSuccess: () => {
        payForm.reset();
        setPayingOpen(false);
      },
    });
  }

  function uploadReceipt(paymentId: number, file: File) {
    setReceiptTargetId(paymentId);
    receiptForm.setData("receipt", file);
    receiptForm.post(route("admin.vendor-payments.receipt.store", paymentId), {
      forceFormData: true,
      preserveScroll: true,
      onFinish: () => {
        receiptForm.reset();
        setReceiptTargetId(null);
      },
    });
  }

  function removePayment(paymentId: number) {
    if (!window.confirm("Remove this payment record? Do this only if it was entered in error.")) return;
    router.delete(route("admin.vendor-payments.destroy", paymentId), { preserveScroll: true });
  }

  const approved = job.quote_status === "approved";

  return (
    <div className="rounded-xl border border-[#0A1F1C]/8 p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="text-[13.5px] font-medium text-[#0A1F1C]">{job.reference ?? `Job #${job.id}`}</div>
          <div className="text-[11px] text-[#0A1F1C]/40">Submitted {formatDate(job.quoted_at)}</div>
        </div>
        <StatusBadge label={QUOTE_STATUS_LABEL[job.quote_status]} tone={QUOTE_STATUS_TONE[job.quote_status]} />
      </div>

      {job.quote_lines.length > 0 && (
        <table className="w-full text-left text-[12.5px]">
          <tbody>
            {job.quote_lines.map((line, i) => (
              <tr key={i}>
                <td className="py-0.5 text-[#0A1F1C]/70">{line.description}</td>
                <td className="py-0.5 text-right text-[#0A1F1C]/70">{money(line.price)}</td>
              </tr>
            ))}
            <tr className="border-t border-[#0A1F1C]/8 font-semibold">
              <td className="py-1">Total</td>
              <td className="py-1 text-right">{money(job.quoted_amount)}</td>
            </tr>
          </tbody>
        </table>
      )}

      {job.quote_notes && (
        <p className="mt-2 text-[12px] text-[#0A1F1C]/60">Note from vendor: {job.quote_notes}</p>
      )}

      {job.quote_review_notes && <p className="mt-2 text-[12px] text-[#B3401F]">Feedback: {job.quote_review_notes}</p>}

      {/* Review — the invoice has to be approved before it can be paid
          (VendorPaymentController::store enforces the same rule). */}
      {job.quote_status === "submitted" && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={approveInvoice}
            className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
          >
            Approve invoice
          </button>
          <button
            onClick={returnInvoice}
            className="rounded-lg border border-[#B3401F]/30 px-2.5 py-1 text-[12px] md:px-3 md:py-1.5 md:text-[12.5px] font-semibold text-[#B3401F]"
          >
            Return for changes
          </button>
        </div>
      )}

      {approved && (
        <div className="mt-3 border-t border-[#0A1F1C]/8 pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12px] text-[#0A1F1C]/60">
              Paid <span className="font-semibold text-[#0A1F1C]">{money(job.amount_paid)}</span> of{" "}
              {money(job.quoted_amount)}
              {job.outstanding > 0 && (
                <span className="text-[#8A6D1D]"> · {money(job.outstanding)} outstanding</span>
              )}
            </div>
            {job.outstanding > 0 && (
              <button
                onClick={() => setPayingOpen((open) => !open)}
                className="rounded-lg bg-[#0B6E4F] px-3 py-1.5 text-[12.5px] font-semibold text-white"
              >
                {payingOpen ? "Cancel" : "Pay vendor"}
              </button>
            )}
          </div>

          {payingOpen && (
            <form onSubmit={submitPayment} className="mb-3 space-y-2 rounded-lg bg-[#0A1F1C]/[0.02] p-3">
              {/* The account this money is going to, in front of the
                  admin at the moment they're sending it — rather than
                  making them scroll back up to the profile block. */}
              {vendor.account_number ? (
                <div className="rounded-lg border border-[#0A1F1C]/10 bg-white px-3 py-2 text-[12.5px]">
                  <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Pay to</div>
                  <div className="text-[#0A1F1C]">
                    {vendor.account_name ?? vendor.name} ·{" "}
                    <span className="font-mono tracking-wide">{vendor.account_number}</span>
                    {vendor.bank_name && <> · {vendor.bank_name}</>}
                  </div>
                  {vendor.bank_details_updated_at && (
                    <div className="text-[11px] text-[#8A6D1D]">
                      Account details last changed {formatDate(vendor.bank_details_updated_at)}.
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-[#B3401F]/25 bg-[#FBEEE9] px-3 py-2 text-[12.5px] text-[#B3401F]">
                  This vendor hasn't added account details yet — ask them to fill them in on their profile, or add
                  them from the vendors list.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Amount (₦)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={job.outstanding}
                    value={payForm.data.amount}
                    onChange={(e) => payForm.setData("amount", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Method</span>
                  <select
                    value={payForm.data.method}
                    onChange={(e) => payForm.setData("method", e.target.value as PaymentMethod)}
                    className="mt-1 w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
                  >
                    {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {METHOD_LABEL[m]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Transfer reference</span>
                  <input
                    type="text"
                    placeholder="Optional — bank/cheque ref"
                    value={payForm.data.transaction_ref}
                    onChange={(e) => payForm.setData("transaction_ref", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Date paid</span>
                  <input
                    type="date"
                    value={payForm.data.paid_at}
                    onChange={(e) => payForm.setData("paid_at", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                  Payment certificate / receipt
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  onChange={(e) => payForm.setData("receipt", e.target.files?.[0] ?? null)}
                  className="mt-1 w-full text-[13px]"
                />
                <span className="text-[11px] text-[#0A1F1C]/40">
                  The vendor sees this and confirms it. You can also attach it later.
                </span>
              </label>

              <input
                type="text"
                placeholder="Note to the vendor (optional)"
                value={payForm.data.note}
                onChange={(e) => payForm.setData("note", e.target.value)}
                className="w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
              />

              {Object.values(payForm.errors).length > 0 && (
                <p className="text-[12px] text-[#B3401F]">{Object.values(payForm.errors)[0]}</p>
              )}

              <button
                disabled={payForm.processing || !payForm.data.amount}
                className="rounded-lg bg-[#0B6E4F] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {payForm.processing ? "Recording…" : "Record payment"}
              </button>
            </form>
          )}

          {job.payments.length > 0 && (
            <ul className="space-y-2">
              {job.payments.map((p) => (
                <li key={p.id} className="rounded-lg border border-[#0A1F1C]/8 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[13px] font-medium text-[#0A1F1C]">
                        {money(p.amount)}{" "}
                        <span className="font-normal text-[#0A1F1C]/40">
                          · {METHOD_LABEL[p.method]} · {formatDate(p.paid_at)}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#0A1F1C]/40">
                        {[p.reference, p.transaction_ref, p.paid_by_name && `by ${p.paid_by_name}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <StatusBadge
                      label={CONFIRMATION_LABEL[p.confirmation_status]}
                      tone={CONFIRMATION_TONE[p.confirmation_status]}
                    />
                  </div>

                  {p.note && <p className="mt-1 text-[12px] text-[#0A1F1C]/60">{p.note}</p>}

                  {p.confirmation_status === "disputed" && p.confirmation_notes && (
                    <p className="mt-1 text-[12px] text-[#B3401F]">Vendor says: {p.confirmation_notes}</p>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px]">
                    {p.has_receipt ? (
                      <a
                        href={route("admin.vendor-payments.receipt", p.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#373461] hover:underline"
                      >
                        {p.receipt_original_name ?? "View receipt"}
                      </a>
                    ) : (
                      <label className="cursor-pointer font-semibold text-[#373461] hover:underline">
                        {receiptForm.processing && receiptTargetId === p.id ? "Uploading…" : "Attach receipt"}
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) uploadReceipt(p.id, file);
                          }}
                        />
                      </label>
                    )}

                    {p.confirmation_status !== "confirmed" && (
                      <button onClick={() => removePayment(p.id)} className="text-[#B3401F]/70 hover:text-[#B3401F]">
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {job.payments.length === 0 && !payingOpen && (
            <p className="text-[12.5px] text-[#0A1F1C]/40">Nothing paid against this invoice yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The vendor onboarding checklist (Vendor_Onboarding_Workflow.docx): the
 * four steps, what's blocking activation, the actions that are valid right
 * now, service mapping, and the vendor's supporting documents. The server
 * decides what's valid (`onboarding.can`) and re-checks on every action.
 */
function OnboardingCard({ vendor, onboarding }: { vendor: Vendor; onboarding: Onboarding }) {
  const { can } = onboarding;
  const [selected, setSelected] = useState<number[]>(
    onboarding.service_types.filter((t) => t.state === "approved").map((t) => t.id)
  );

  const act = (name: string, data: Record<string, unknown> = {}, method: "patch" | "put" = "patch") =>
    router[method](route(name, vendor.id), data, { preserveScroll: true });

  function requestChanges() {
    const verification_notes = window.prompt(
      `What should ${vendor.name} fix before resubmitting? This note is shown on their profile page.`
    );
    if (verification_notes) act("admin.vendors.reject", { verification_notes });
  }

  function suspend() {
    const suspension_reason = window.prompt(
      `Why is ${vendor.name} being suspended? This is shown to the vendor. Existing jobs are not affected.`
    );
    if (suspension_reason) act("admin.vendors.suspend", { suspension_reason });
  }

  const toggle = (id: number) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const btn = "rounded-lg px-3 py-1.5 text-[12.5px] font-semibold";

  return (
    <div className="mb-5 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
      <div className="mb-4 text-[15px] font-semibold text-[#0A1F1C]">Onboarding</div>

      <ol className="mb-4 grid gap-2 sm:grid-cols-4">
        {onboarding.steps.map((st, i) => (
          <li
            key={st.key}
            className={`rounded-xl border px-3 py-2 text-[12px] ${
              st.state === "done"
                ? "border-[#373461]/20 bg-[#373461]/5 text-[#373461]"
                : st.state === "current"
                  ? "border-[#C9A227]/40 bg-[#FBF3E1] text-[#8a6d16]"
                  : "border-[#0A1F1C]/8 text-[#0A1F1C]/40"
            }`}
          >
            <span className="font-semibold">{st.state === "done" ? "✓" : i + 1}</span> {st.label}
          </li>
        ))}
      </ol>

      <div className="mb-4 space-y-1 text-[12.5px] text-[#0A1F1C]/60">
        <div>
          Screening:{" "}
          {onboarding.screening.passed_at
            ? `passed ${formatDate(onboarding.screening.passed_at)}${onboarding.screening.by ? ` by ${onboarding.screening.by}` : ""}`
            : "not yet approved"}
        </div>
        <div>
          Partnership agreement:{" "}
          {onboarding.agreement.accepted_at
            ? `accepted ${formatDate(onboarding.agreement.accepted_at)} (${onboarding.agreement.version})${onboarding.agreement.outdated ? " — older version" : ""}`
            : "not yet accepted"}
        </div>
        {onboarding.suspension.reason && vendor.verification_status === "suspended" && (
          <div className="text-[#B3401F]">Suspended: {onboarding.suspension.reason}</div>
        )}
      </div>

      {onboarding.blockers.length > 0 && (
        <ul className="mb-4 list-disc rounded-xl bg-[#FBF3E1] py-2 pl-8 pr-3 text-[12.5px] text-[#8A6D1D]">
          {onboarding.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {can.start_review && (
          <button onClick={() => act("admin.vendors.start-review")} className={`${btn} bg-[#373461] text-white`}>
            Start review
          </button>
        )}
        {can.approve_screening && (
          <button
            onClick={() => confirm("Documents, qualifications and licences check out? The vendor will be asked to accept the partnership agreement.") && act("admin.vendors.approve-screening")}
            className={`${btn} bg-[#373461] text-white`}
          >
            Approve screening
          </button>
        )}
        {can.activate && (
          <button onClick={() => act("admin.vendors.activate")} className={`${btn} bg-[#2f7d4f] text-white`}>
            Activate vendor
          </button>
        )}
        {can.request_changes && (
          <button onClick={requestChanges} className={`${btn} border border-[#B3401F] text-[#B3401F]`}>
            Request changes
          </button>
        )}
        {can.suspend && (
          <button onClick={suspend} className={`${btn} border border-[#B3401F] text-[#B3401F]`}>
            Suspend
          </button>
        )}
        {can.reinstate && (
          <button onClick={() => act("admin.vendors.reinstate")} className={`${btn} bg-[#373461] text-white`}>
            Reinstate
          </button>
        )}
      </div>

      {can.map_services && (
        <div className="mb-5 border-t border-[#0A1F1C]/8 pt-4">
          <div className="mb-1 text-[13px] font-semibold text-[#0A1F1C]">Service mapping</div>
          <p className="mb-2 text-[12px] text-[#0A1F1C]/50">
            Categories this vendor can be assigned work in. Dashed = requested by the vendor, not yet approved.
          </p>
          <div className="mb-3 flex flex-wrap gap-2">
            {onboarding.service_types.map((t) => {
              const on = selected.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t.id)}
                  className={`rounded-full border px-3 py-1 text-[12px] font-medium ${
                    on
                      ? "border-[#373461] bg-[#373461] text-white"
                      : t.state === "requested"
                        ? "border-dashed border-[#C9A227] bg-[#FBF3E1] text-[#8a6d16]"
                        : "border-[#0A1F1C]/15 text-[#0A1F1C]/60"
                  }`}
                >
                  {t.name}
                  {t.state === "requested" && !on ? " (requested)" : ""}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => act("admin.vendors.services.map", { service_type_ids: selected }, "put")}
            className={`${btn} border border-[#373461] text-[#373461]`}
          >
            Save mapping
          </button>
        </div>
      )}

      <div className="border-t border-[#0A1F1C]/8 pt-4">
        <div className="mb-1 text-[13px] font-semibold text-[#0A1F1C]">Supporting documents</div>
        {onboarding.documents.length === 0 ? (
          <p className="text-[12.5px] text-[#0A1F1C]/40">Nothing uploaded.</p>
        ) : (
          <ul className="space-y-1 text-[13px]">
            {onboarding.documents.map((d) => (
              <li key={d.id}>
                <a
                  href={route("admin.vendors.documents.show", [vendor.id, d.id])}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#373461] hover:underline"
                >
                  {d.name}
                </a>{" "}
                <span className="text-[#0A1F1C]/40">· {formatDate(d.uploaded_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function VendorShow({
  vendor,
  jobs,
  stats,
  onboarding,
}: {
  vendor: Vendor;
  jobs: Job[];
  stats: Stats;
  onboarding: Onboarding;
}) {
  const quoteHistory = jobs
    .filter((j) => j.quoted_at)
    .slice()
    .sort((a, b) => new Date(b.quoted_at as string).getTime() - new Date(a.quoted_at as string).getTime());

  return (
    <>
      <Head title={vendor.name} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{vendor.name}</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">{vendor.email} · {vendor.category}</p>
      </div>

      <div className="mb-4">
        <Link href={route("admin.vendors.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to vendors
        </Link>
      </div>

      <div className="mb-4 flex justify-end">
        <Link
          href={route("admin.vendor-chat.show", vendor.id)}
          className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
        >
          Message vendor
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3 lg:grid-cols-6">
        {statCard("Jobs assigned", stats.jobs_assigned)}
        {statCard("Job success count", stats.jobs_completed, "#373461")}
        {statCard("Invoices awaiting review", stats.invoices_pending_review, "#8a6d16")}
        {statCard("Approved invoices", money(stats.total_approved))}
        {statCard("Total disbursed", money(stats.total_disbursed), "#0B6E4F")}
        {statCard("Outstanding", money(stats.outstanding), "#B3401F")}
      </div>

      {(stats.payments_awaiting_confirmation > 0 || stats.payments_disputed > 0) && (
        <div className="mb-5 flex flex-wrap gap-2">
          {stats.payments_awaiting_confirmation > 0 && (
            <div className="rounded-xl border border-[#C9A227]/30 bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
              {stats.payments_awaiting_confirmation} payment
              {stats.payments_awaiting_confirmation === 1 ? "" : "s"} still waiting on this vendor to confirm receipt.
            </div>
          )}
          {stats.payments_disputed > 0 && (
            <div className="rounded-xl border border-[#B3401F]/30 bg-[#FBEEE9] px-3 py-2 text-[12.5px] text-[#B3401F]">
              {stats.payments_disputed} payment{stats.payments_disputed === 1 ? "" : "s"} disputed — see the invoice
              below.
            </div>
          )}
        </div>
      )}

      {/* Profile */}
      <div className="mb-5 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <div className="text-[18px] font-semibold text-[#0A1F1C]">{vendor.name}</div>
            <div className="text-[13px] text-[#0A1F1C]/50">Added {formatDate(vendor.created_at)}</div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge label={VERIFICATION_LABEL[vendor.verification_status]} tone={VERIFICATION_TONE[vendor.verification_status]} />
            <span className={`text-[13px] font-semibold ${vendor.is_active ? "text-[#373461]" : "text-[#B3401F]"}`}>
              {vendor.is_active ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Contact name">{vendor.contact_name}</Field>
          <Field label="Email">{vendor.email}</Field>
          <Field label="Phone">{vendor.phone}</Field>
          <Field label="Address">{vendor.address}</Field>
          <Field label="Registration no.">{vendor.registration_number}</Field>
          <Field label="Coverage">{vendor.service_coverage}</Field>
          <Field label="Category">{vendor.category}</Field>
          <Field label="Service type">{vendor.service_type}</Field>
          <Field label="Payment term">{vendor.payment_term}</Field>
          <Field label="Bank">{vendor.bank_name}</Field>
          <Field label="Account name">{vendor.account_name}</Field>
          <Field label="Account number">
            {vendor.account_number ? (
              <span className="font-mono tracking-wide">{vendor.account_number}</span>
            ) : (
              "—"
            )}
          </Field>
          <Field label="Linked login">{vendor.user ? `${vendor.user.name} (${vendor.user.email})` : "No login yet"}</Field>
          <Field label="Activated by">
            {vendor.verified_at ? `${vendor.verified_by?.name ?? "—"} on ${formatDate(vendor.verified_at)}` : "—"}
          </Field>
          <Field label="Document">
            {vendor.document_path ? (
              <a
                href={route("admin.vendors.document", vendor.id)}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#373461] hover:underline"
              >
                {vendor.document_original_name ?? "View file"}
              </a>
            ) : (
              "—"
            )}
          </Field>
        </div>

        {vendor.notes && (
          <div className="mt-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Admin notes</div>
            <p className="mt-1 text-[14px] text-[#0A1F1C]/80">{vendor.notes}</p>
          </div>
        )}

        {vendor.qualifications && (
          <div className="mt-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Qualifications & licences</div>
            <p className="mt-1 whitespace-pre-line text-[14px] text-[#0A1F1C]/80">{vendor.qualifications}</p>
          </div>
        )}

        {vendor.verification_status === "rejected" && vendor.verification_notes && (
          <div className="mt-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#B3401F]">Sent back for changes</div>
            <p className="mt-1 text-[14px] text-[#0A1F1C]/80">{vendor.verification_notes}</p>
          </div>
        )}
      </div>

      <OnboardingCard vendor={vendor} onboarding={onboarding} />

      {/* Assigned jobs */}
      <div className="mb-5">
        <SectionCard title="Assigned jobs">
          {jobs.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">No jobs have been assigned to this vendor yet.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/8">
              <ResponsiveTable className="text-[13px]">
                <thead className="bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                  <tr>
                    <th className="px-3 py-2">Job</th>
                    <th className="px-3 py-2">Client</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Invoice total</th>
                    <th className="px-3 py-2">Assigned</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((j) => (
                    <tr key={j.id} className="border-t border-[#0A1F1C]/6">
                      <td data-cell="title" className="px-3 py-2">
                        <div className="font-medium text-[#0A1F1C]">{j.reference ?? `#${j.id}`}</div>
                        <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">
                          {[j.type_label, j.service_name].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td data-cell="meta" data-label="Client" className="px-3 py-2 text-[#0A1F1C]/70">{j.client_name ?? "—"}</td>
                      <td data-cell="status" className="px-3 py-2">
                        <StatusBadge label={STATUS_LABEL[j.status]} tone={STATUS_TONE[j.status]} />
                      </td>
                      <td data-cell="meta" data-label="Invoice total" className="px-3 py-2 text-right text-[#0A1F1C]/80">{money(j.quoted_amount)}</td>
                      <td data-cell="meta" data-label="Assigned" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(j.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Vendor invoices: review, pay, and the receipts the vendor confirms */}
      <div>
        <SectionCard title="Invoices & payments">
          {quoteHistory.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">This vendor hasn't submitted an invoice yet.</p>
          ) : (
            <div className="space-y-4">
              {quoteHistory.map((j) => (
                <InvoiceCard key={j.id} job={j} vendor={vendor} />
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}

VendorShow.layout = {
  breadcrumbs: [
    { title: "Vendors", href: "/admin/vendors" },
    { title: "Vendor details", href: "#" },
  ],
};
