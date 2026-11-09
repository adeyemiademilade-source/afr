import { Head, Link, router } from "@inertiajs/react";
import { ArrowLeft, RotateCcw, XCircle } from "lucide-react";
import { route } from "ziggy-js";

import {
  TicketPriorityBadge,
  TicketReplyBox,
  TicketStatusBadge,
  TicketThread,
  formatDateTime,
  type TicketMessageItem,
  type TicketRow,
} from "@/components/ticket-thread";

interface Props {
  ticket: TicketRow;
  messages: TicketMessageItem[];
}

export default function Show({ ticket, messages }: Props) {
  const closed = ticket.closed;
  const resolved = ticket.status === "resolved";

  return (
    <>
      <Head title={`${ticket.reference} · ${ticket.subject}`} />

      <Link href={route("portal.support.index")} className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#373461] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All tickets
      </Link>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">{ticket.reference}</p>
          <h1 className="mt-0.5 font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{ticket.subject}</h1>
          <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">
            To {ticket.department}
            {ticket.assignee ? ` · Handled by ${ticket.assignee}` : ""} · Opened {formatDateTime(ticket.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(ticket.priority === "high" || ticket.priority === "urgent") && (
            <TicketPriorityBadge priority={ticket.priority} label={ticket.priority_label} />
          )}
          <TicketStatusBadge status={ticket.status} label={ticket.status_label} />
        </div>
      </div>

      {ticket.status === "awaiting_client" && (
        <p className="mb-3 rounded-lg bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
          {ticket.department} replied and is waiting to hear back from you.
        </p>
      )}

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-5">
        <TicketThread messages={messages} otherLabel={ticket.department ?? "Support team"} />
      </div>

      <div className="mt-4 space-y-3">
        {closed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-3">
            <p className="text-[13px] text-[#0A1F1C]/60">This ticket is closed. Still need help?</p>
            <button
              type="button"
              onClick={() => router.patch(route("portal.support.reopen", ticket.id), {}, { preserveScroll: true })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reopen ticket
            </button>
          </div>
        ) : (
          <>
            {resolved && (
              <p className="rounded-lg bg-[#EAE9F4] px-3 py-2 text-[12.5px] text-[#373461]">
                This ticket was marked resolved. Replying below will reopen it.
              </p>
            )}
            <TicketReplyBox
              action={route("portal.support.reply", ticket.id)}
              note={`Your reply goes to ${ticket.department} and is also sent by email.`}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Close this ticket? You can reopen it later.")) {
                    router.patch(route("portal.support.close", ticket.id), {}, { preserveScroll: true });
                  }
                }}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/55 hover:text-[#B3401F]"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Close ticket
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Support tickets", href: "/portal/support" },
    { title: "Ticket", href: "#" },
  ],
};
