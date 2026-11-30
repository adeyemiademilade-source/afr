import { router } from "@inertiajs/react";
import { Loader2, MessageSquare, Send, Trash2, X } from "lucide-react";
import { useState } from "react";
import { route } from "ziggy-js";
import { formatDate } from "@/lib/order-status";

// Mirrors App\Support\OrderComments::payload().
export type OrderComment = {
  id: number;
  body: string;
  created_at: string;
  author: string;
  is_staff: boolean;
  is_mine: boolean;
};

// "answer:{question key}" / "document:{id}" => thread.
export type CommentMap = Record<string, OrderComment[]>;

export type CommentTarget = { type: "answer" | "document"; key: string | number };

// Which kind of order a page is showing: a standalone service order or a
// package order (Engagement). Picks the endpoints the shared cards post to.
export type OrderScope = "service-order" | "engagement";

export const ORDER_ROUTES: Record<OrderScope, { comments: string; answers: string; documentable: string }> = {
  "service-order": {
    comments: "portal.services.comments.store",
    answers: "portal.services.answers.update",
    documentable: "service-order",
  },
  engagement: {
    comments: "portal.business-registration.comments.store",
    answers: "portal.business-registration.answers.update",
    documentable: "engagement",
  },
};

export function commentKey(target: CommentTarget): string {
  return `${target.type}:${target.key}`;
}

/**
 * The comment thread under one document or answer on the client's order
 * page: the messages so far (the client's own can be taken back), plus a
 * box to add another. Collapsed to a "Comment" link until there's
 * something to read or the client opens it.
 */
export default function CommentThread({
  orderId,
  target,
  comments,
  scope = "service-order",
}: {
  orderId: number;
  target: CommentTarget;
  comments: OrderComment[];
  scope?: OrderScope;
}) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasComments = comments.length > 0;
  const expanded = open || hasComments;

  const submit = () => {
    const text = body.trim();
    if (!text || busy) return;

    setBusy(true);
    setError(null);

    router.post(
      route(ORDER_ROUTES[scope].comments, orderId),
      { target_type: target.type, target_key: String(target.key), body: text },
      {
        preserveScroll: true,
        onSuccess: () => {
          setBody("");
          setOpen(false);
        },
        onError: (errors) => setError(Object.values(errors)[0] ?? "Couldn't post your comment."),
        onFinish: () => setBusy(false),
      },
    );
  };

  const remove = (id: number) =>
    router.delete(route("portal.services.comments.destroy", id), { preserveScroll: true });

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#373461] hover:underline"
      >
        <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
        Comment
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 border-l-2 border-[#373461]/20 pl-2.5 md:mt-3 md:pl-3">
      {comments.map((c) => (
        <div
          key={c.id}
          className={`rounded-xl px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px] ${c.is_staff ? "bg-[#373461]/[0.06]" : "bg-[#0A1F1C]/[0.04]"}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11.5px] text-[#0A1F1C]/65 md:text-[12px]">
            <span className="font-semibold text-[#0A1F1C]">{c.is_mine ? "You" : c.author}</span>
            <span className="flex items-center gap-3">
              <span>{formatDate(c.created_at)}</span>
              {c.is_mine && (
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  className="inline-flex items-center gap-1 hover:text-[#B3401F]"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Delete
                </button>
              )}
            </span>
          </div>
          <p className="mt-1 whitespace-pre-line break-words text-[#0A1F1C]">{c.body}</p>
        </div>
      ))}

      <div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder={hasComments ? "Reply…" : "Leave a comment for your advisor…"}
          className="w-full rounded-xl border border-[#0A1F1C]/20 px-2.5 py-1.5 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461] md:px-3 md:py-2 md:text-[14px]"
        />
        {error && <div className="mt-1 text-[13px] text-[#B3401F]">{error}</div>}
        <div className="mt-1 flex items-center gap-3">
          <button
            type="button"
            onClick={submit}
            disabled={busy || body.trim() === ""}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#373461] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{busy ? "Posting…" : "Post comment"}</span>
          </button>
          {!hasComments && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1.5 text-[13px] text-[#0A1F1C]/65 hover:text-[#0A1F1C]"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
