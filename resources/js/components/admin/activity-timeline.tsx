import { useState } from "react";
import {
  ArrowRightLeft,
  BadgeCheck,
  CircleDollarSign,
  FilePlus2,
  FileX2,
  History,
  RefreshCw,
  StickyNote,
  Undo2,
  UserRound,
  type LucideIcon,
} from "lucide-react";

// One row of the audit trail, as built by App\Support\CaseActivityFeed.
export type ActivityItem = {
  id: number;
  event: string;
  summary: string;
  actor_name: string;
  actor_role: string | null;
  // Which filing it concerns (reference · service) — null for case-level events.
  filing: string | null;
  // Notes edits carry the before/after text.
  detail: { from: string | null; to: string | null } | null;
  created_at: string;
};

const ICONS: Record<string, LucideIcon> = {
  created: History,
  status_changed: ArrowRightLeft,
  advisor_assigned: UserRound,
  sla_changed: ArrowRightLeft,
  notes_changed: StickyNote,
  sub_status_changed: ArrowRightLeft,
  documents_required_changed: ArrowRightLeft,
  payment_received: CircleDollarSign,
  payment_refunded: Undo2,
  document_uploaded: FilePlus2,
  document_replaced: RefreshCw,
  document_approved: BadgeCheck,
  document_rejected: FileX2,
  document_reopened: RefreshCw,
};

const ROLE_LABEL: Record<string, string> = {
  advisor: "Advisor",
  admin: "Admin",
  staff: "Staff",
  client: "Client",
  vendor: "Vendor",
};

const COLLAPSED_COUNT = 8;

function when(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * Read-only history of a case or filing: who changed what, newest first.
 * Shows the latest few entries and expands to the rest; a notes edit can be
 * opened to see the text before and after.
 */
export default function ActivityTimeline({ activity }: { activity: ActivityItem[] }) {
  const [showAll, setShowAll] = useState(false);
  const [openDetail, setOpenDetail] = useState<number | null>(null);

  if (!activity || activity.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-3 text-[12.5px] text-[#0A1F1C]/45">
        <History size={15} /> No activity recorded yet. Changes from now on will appear here.
      </div>
    );
  }

  const visible = showAll ? activity : activity.slice(0, COLLAPSED_COUNT);

  return (
    <div>
      <ol className="space-y-3">
        {visible.map((a) => {
          const Icon = ICONS[a.event] ?? History;
          return (
            <li key={a.id} className="flex gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#373461]/10 text-[#373461]">
                <Icon size={13} />
              </span>
              <div className="min-w-0 flex-1 border-b border-[#0A1F1C]/6 pb-3 last:border-0 last:pb-0">
                <p className="break-words text-[13px] leading-snug text-[#0A1F1C]">{a.summary}</p>
                <p className="mt-0.5 text-[11px] text-[#0A1F1C]/40">
                  {a.actor_name}
                  {a.actor_role ? ` (${ROLE_LABEL[a.actor_role] ?? a.actor_role})` : ""} · {when(a.created_at)}
                  {a.filing ? ` · ${a.filing}` : ""}
                </p>
                {a.detail && (
                  <>
                    <button
                      type="button"
                      onClick={() => setOpenDetail(openDetail === a.id ? null : a.id)}
                      className="mt-1 text-[11.5px] font-semibold text-[#373461] hover:underline"
                    >
                      {openDetail === a.id ? "Hide changes" : "Show changes"}
                    </button>
                    {openDetail === a.id && (
                      <div className="mt-1.5 space-y-1.5 text-[12px] leading-snug">
                        <div className="rounded-lg bg-[#B3401F]/[0.06] px-2.5 py-1.5">
                          <span className="text-[10.5px] uppercase tracking-wide text-[#0A1F1C]/40">Before</span>
                          <p className="whitespace-pre-line break-words text-[#0A1F1C]/80">{a.detail.from || "—"}</p>
                        </div>
                        <div className="rounded-lg bg-[#0B6E4F]/[0.07] px-2.5 py-1.5">
                          <span className="text-[10.5px] uppercase tracking-wide text-[#0A1F1C]/40">After</span>
                          <p className="whitespace-pre-line break-words text-[#0A1F1C]/80">{a.detail.to || "—"}</p>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {activity.length > COLLAPSED_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-3 text-[12px] font-semibold text-[#373461] hover:underline"
        >
          {showAll ? "Show fewer" : `Show all ${activity.length} entries`}
        </button>
      )}
    </div>
  );
}
