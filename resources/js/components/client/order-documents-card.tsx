import { router } from "@inertiajs/react";
import { Eye, Loader2, RefreshCw, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { route } from "ziggy-js";
import CommentThread, {
  type CommentMap,
  commentKey,
  ORDER_ROUTES,
  type OrderScope,
} from "@/components/client/order-comments";
import ActionMenu from "@/components/client/action-menu";
import { IconLabel, REVIEW_ICON } from "@/components/client/status-icon";
import { formatDate } from "@/lib/order-status";

// Mirrors App\Support\ClientOrderPayload::document().
export type OrderDocument = {
  id: number;
  label: string;
  type: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  original_filename: string | null;
  size: string | null;
  created_at: string;
  source: "client" | "staff";
  uploaded_by: string | null;
  scope: string | null;
  can_remove: boolean;
  // Only sent by the service-order page; absent = can't replace.
  can_replace?: boolean;
};

// A slot from the service's required-documents schema.
export type RequiredDocument = { type: string; label: string };

// An advisor's "please send us X" — mirrors ClientOrderPayload::documentRequest().
// documentable_* is where the upload for it must be posted.
export type DocumentRequestItem = {
  id: number;
  label: string;
  note: string | null;
  documentable_type: "engagement" | "service-order" | null;
  documentable_id: number;
  created_at: string;
};

const REVIEW: Record<string, { label: string; tone: "gold" | "green" | "red" }> = {
  pending: { label: "Awaiting review", tone: "gold" },
  approved: { label: "Approved", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
};

const INPUT =
  "w-full min-w-0 rounded-xl border border-[#0A1F1C]/20 bg-white px-2.5 py-1.5 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461] file:mr-2 file:rounded-md file:border-0 file:bg-[#373461]/10 file:px-2 file:py-1 file:text-[12px] file:font-semibold file:text-[#373461] md:px-3 md:py-2 md:text-[14px]";

/**
 * One document. Given an `orderId` (the service-order page) it also
 * carries a comment thread and, for the client's own pending/rejected
 * uploads, a "Replace file" action; without one it's the plain row the
 * registration page has always used.
 */
export function DocumentRow({
  doc,
  orderId,
  comments = [],
  scope = "service-order",
}: {
  doc: OrderDocument;
  orderId?: number;
  comments?: CommentMap[string];
  scope?: OrderScope;
}) {
  const isStaff = doc.source === "staff";
  const review = REVIEW[doc.status] ?? REVIEW.pending;
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = [
    isStaff ? doc.uploaded_by : doc.original_filename,
    doc.scope,
    doc.size,
    formatDate(doc.created_at),
  ].filter(Boolean);

  const replaceWith = (file: File | undefined) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    router.post(
      route("portal.documents.replace", doc.id),
      { file },
      {
        forceFormData: true,
        preserveScroll: true,
        onError: (errors) => setError(Object.values(errors)[0] ?? "Couldn't replace the file."),
        onFinish: () => {
          setUploading(false);
          if (fileInput.current) fileInput.current.value = "";
        },
      },
    );
  };

  const statusLabel = !isStaff ? (
    <IconLabel icon={REVIEW_ICON[doc.status] ?? REVIEW_ICON.pending} label={review.label} tone={review.tone} />
  ) : null;

  return (
    <div className="rounded-xl border border-[#0A1F1C]/15 p-2.5 md:p-3">
      <div className="flex items-start justify-between gap-2 md:items-center md:gap-3">
        <div className="min-w-0 flex-1">
          <a
            href={route("portal.documents.preview", doc.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="break-words text-[13.5px] font-semibold text-[#373461] hover:underline md:text-[14.5px]"
          >
            {doc.label}
          </a>
          <div className="break-all text-[11.5px] text-[#0A1F1C]/65 md:break-words md:text-[12px]">{meta.join(" · ")}</div>
          {!isStaff && doc.status === "rejected" && doc.rejection_reason && (
            <div className="mt-1 text-[12.5px] text-[#B3401F] md:text-[13px]">{doc.rejection_reason}</div>
          )}
          {/* Phones: the review state sits under the file details. */}
          {statusLabel && <div className="mt-1.5 md:hidden">{statusLabel}</div>}
        </div>

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          {/* Staff uploads are deliverables, not submissions — there's no
              review state worth showing for them. */}
          {statusLabel && <div className="hidden md:block">{statusLabel}</div>}

          {doc.can_replace && orderId !== undefined && (
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => replaceWith(e.target.files?.[0])}
            />
          )}

          <ActionMenu
            label={`Actions for ${doc.label}`}
            className="-mr-1.5 md:mr-0"
            actions={[
              {
                label: "View",
                icon: <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />,
                href: route("portal.documents.preview", doc.id),
                external: true,
              },
              {
                label: uploading ? "Uploading…" : "Replace file",
                icon: uploading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                ),
                disabled: uploading,
                hidden: !(doc.can_replace && orderId !== undefined),
                onClick: () => fileInput.current?.click(),
              },
              {
                label: "Remove",
                icon: <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />,
                tone: "danger",
                hidden: !doc.can_remove,
                onClick: () => router.delete(route("portal.documents.destroy", doc.id), { preserveScroll: true }),
              },
            ]}
          />
        </div>
      </div>

      {error && <div className="mt-1 text-[13px] text-[#B3401F]">{error}</div>}

      {orderId !== undefined && (
        <CommentThread orderId={orderId} scope={scope} target={{ type: "document", key: doc.id }} comments={comments} />
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

const CARD = "rounded-2xl border border-[#0A1F1C]/15 bg-white shadow-sm shadow-[#373461]/10 p-4 md:p-6";

/**
 * Everything on file for an order, split by who put it there: documents
 * DASFORMATION's admin/advisor uploaded for the client, and the client's
 * own uploads. `children`, when given, replaces the automatic "Your
 * uploads" list — the registration page passes its upload checklist there.
 *
 * (The service-order page uses the two separate cards below instead.)
 */
export default function OrderDocumentsCard({
  documents,
  children,
}: {
  documents: OrderDocument[];
  children?: ReactNode;
}) {
  const fromTeam = documents.filter((d) => d.source === "staff");
  const fromClient = documents.filter((d) => d.source !== "staff");

  return (
    <section className={CARD}>
      <h2 className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C] md:mb-4 md:text-[14px]">Documents</h2>

      <div className="space-y-5">
        <Group title="Provided by DASFORMATION">
          {fromTeam.length > 0 ? (
            fromTeam.map((d) => <DocumentRow key={d.id} doc={d} />)
          ) : (
            <p className="text-[12.5px] text-[#0A1F1C]/65 md:text-[13.5px]">
              Nothing yet — documents DASformation team prepares for you will appear here.
            </p>
          )}
        </Group>

        <Group title="Your uploads">
          {children ??
            (fromClient.length > 0 ? (
              fromClient.map((d) => <DocumentRow key={d.id} doc={d} />)
            ) : (
              <p className="text-[12.5px] text-[#0A1F1C]/65 md:text-[13.5px]">You haven't uploaded anything for this order.</p>
            ))}
        </Group>
      </div>
    </section>
  );
}

/**
 * Documents DASFORMATION's team prepared for the client. Read-only —
 * but the client can comment on each one.
 */
export function StaffDocumentsCard({
  documents,
  orderId,
  comments = {},
  scope = "service-order",
  commentOrderId,
  commentScope,
}: {
  documents: OrderDocument[];
  orderId: number;
  comments?: CommentMap;
  scope?: OrderScope;
  // Where the comment threads live when that isn't this order — a service
  // bundled in a package keeps its threads on the package order.
  commentOrderId?: number;
  commentScope?: OrderScope;
}) {
  const fromTeam = documents.filter((d) => d.source === "staff");

  return (
    <section className={CARD}>
      <h2 className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C] md:mb-4 md:text-[14px]">Documents from DASFORMATION</h2>

      {fromTeam.length > 0 ? (
        <div className="space-y-2">
          {fromTeam.map((d) => (
            <DocumentRow
              key={d.id}
              doc={d}
              orderId={commentOrderId ?? orderId}
              scope={commentScope ?? scope}
              comments={comments[commentKey({ type: "document", key: d.id })] ?? []}
            />
          ))}
        </div>
      ) : (
        <p className="text-[12.5px] text-[#0A1F1C]/65 md:text-[13.5px]">
          Nothing yet — documents DASformation team prepares for you will appear here.
        </p>
      )}
    </section>
  );
}

/**
 * The client's own uploads: replace a pending/rejected file, comment on
 * any of them, and (while the order is open) add another document.
 */
export function ClientDocumentsCard({
  documents,
  orderId,
  requiredDocuments = [],
  requests = [],
  canEdit = false,
  comments = {},
  scope = "service-order",
  commentOrderId,
  commentScope,
}: {
  documents: OrderDocument[];
  orderId: number;
  requiredDocuments?: RequiredDocument[];
  // Documents the advisor has specifically asked for (open requests only).
  requests?: DocumentRequestItem[];
  canEdit?: boolean;
  comments?: CommentMap;
  scope?: OrderScope;
  // Uploads go to orderId/scope; comment threads to these when set.
  commentOrderId?: number;
  commentScope?: OrderScope;
}) {
  const fromClient = documents.filter((d) => d.source !== "staff");
  const uploadedTypes = new Set(fromClient.map((d) => d.type));
  // Required slots nothing has been uploaded against yet.
  const stillNeeded = requiredDocuments.filter((slot) => !uploadedTypes.has(slot.type));

  const [type, setType] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [answeringId, setAnsweringId] = useState<number | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const requestInput = useRef<HTMLInputElement>(null);
  const pendingRequest = useRef<DocumentRequestItem | null>(null);

  // Picks the file for one specific request and posts it back against the
  // case/filing the request belongs to (not necessarily this page's order).
  const answerRequest = (file: File | undefined) => {
    const target = pendingRequest.current;
    if (!file || !target || !target.documentable_type) return;

    setAnsweringId(target.id);
    setRequestError(null);

    router.post(
      route("portal.documents.store"),
      {
        documentable_type: target.documentable_type,
        documentable_id: target.documentable_id,
        type: "other",
        description: target.label,
        document_request_id: target.id,
        file,
      },
      {
        forceFormData: true,
        preserveScroll: true,
        onError: (errors) => setRequestError(Object.values(errors)[0] ?? "Couldn't upload that file."),
        onFinish: () => {
          setAnsweringId(null);
          pendingRequest.current = null;
          if (requestInput.current) requestInput.current.value = "";
        },
      },
    );
  };

  const isOther = type === "other";
  const canSubmit = !!type && !!file && (!isOther || description.trim() !== "") && !busy;

  const upload = () => {
    if (!canSubmit || !file) return;

    setBusy(true);
    setError(null);

    router.post(
      route("portal.documents.store"),
      {
        documentable_type: ORDER_ROUTES[scope].documentable,
        documentable_id: orderId,
        type,
        description: isOther ? description.trim() : null,
        file,
      },
      {
        forceFormData: true,
        preserveScroll: true,
        onSuccess: () => {
          setType("");
          setDescription("");
          setFile(null);
          if (fileInput.current) fileInput.current.value = "";
        },
        onError: (errors) => setError(Object.values(errors)[0] ?? "Couldn't upload that file."),
        onFinish: () => setBusy(false),
      },
    );
  };

  return (
    <section className={CARD}>
      <h2 className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C] md:mb-4 md:text-[14px]">Your documents</h2>

      {requests.length > 0 && (
        <div className="mb-4 rounded-xl border border-[#8A6D1D]/30 bg-[#FBF3E1] p-3 md:p-4">
          <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-[#8A6D1D]">Requested by your advisor</div>
          <input
            ref={requestInput}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="hidden"
            onChange={(e) => answerRequest(e.target.files?.[0])}
          />
          <ul className="space-y-2.5">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="min-w-0">
                  <div className="break-words text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14.5px]">{r.label}</div>
                  {r.note && <div className="break-words text-[12.5px] text-[#0A1F1C]/75 md:text-[13px]">{r.note}</div>}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={answeringId !== null}
                    onClick={() => {
                      pendingRequest.current = r;
                      requestInput.current?.click();
                    }}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50 md:text-[13.5px]"
                  >
                    {answeringId === r.id ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{answeringId === r.id ? "Uploading…" : "Upload"}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
          {requestError && <div className="mt-2 text-[13px] text-[#B3401F]">{requestError}</div>}
        </div>
      )}

      {fromClient.length > 0 ? (
        <div className="space-y-2">
          {fromClient.map((d) => (
            <DocumentRow
              key={d.id}
              doc={d}
              orderId={commentOrderId ?? orderId}
              scope={commentScope ?? scope}
              comments={comments[commentKey({ type: "document", key: d.id })] ?? []}
            />
          ))}
        </div>
      ) : (
        <p className="text-[12.5px] text-[#0A1F1C]/65 md:text-[13.5px]">You haven't uploaded anything for this order.</p>
      )}

      {stillNeeded.length > 0 && (
        <p className="mt-3 text-[12.5px] text-[#8A6D1D] md:text-[13px]">
          Still needed: {stillNeeded.map((slot) => slot.label).join(", ")}
        </p>
      )}

      {canEdit && (
        <div className="mt-4 border-t border-[#0A1F1C]/15 pt-3 md:mt-5 md:pt-4">
          <div className="mb-2 text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">Add a document</div>

          <div className="grid gap-2 md:gap-3 sm:grid-cols-2">
            <select value={type} onChange={(e) => setType(e.target.value)} className={INPUT}>
              <option value="">Choose what you're uploading…</option>
              {requiredDocuments.map((slot) => (
                <option key={slot.type} value={slot.type}>
                  {slot.label}
                  {uploadedTypes.has(slot.type) ? " (already uploaded)" : ""}
                </option>
              ))}
              <option value="other">Other document</option>
            </select>

            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className={INPUT}
            />

            {isOther && (
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                placeholder="What is this document?"
                className={`${INPUT} sm:col-span-2`}
              />
            )}
          </div>

          {error && <div className="mt-2 text-[13px] text-[#B3401F]">{error}</div>}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              onClick={upload}
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50 md:px-4 md:py-2 md:text-[14px]"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{busy ? "Uploading…" : "Upload"}</span>
            </button>
            <span className="text-[11.5px] text-[#0A1F1C]/65 md:text-[12.5px]">PDF, JPG or PNG, up to 10 MB.</span>
          </div>
        </div>
      )}
    </section>
  );
}