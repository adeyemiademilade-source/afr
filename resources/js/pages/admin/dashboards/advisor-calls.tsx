import { Head, router } from "@inertiajs/react";
import React, { useState } from "react";
import StatusBadge from "@/components/admin/status-badge";
import { AlertTriangle, CalendarClock, CheckCircle2, Clock, Mail, Phone, PhoneCall, RotateCcw, StickyNote } from "lucide-react";

// ---------------------------------------------------------------------
// Types — mirror App\Http\Controllers\Admin\AdvisorCallController::index().
// ---------------------------------------------------------------------
type CallStatus = "assigned" | "completed" | "cancelled";

type CallRow = {
  id: number;
  reference: string;
  name: string;
  email: string | null;
  phone: string | null;
  topic: string | null;
  notes: string | null;
  // What the caller asked for vs. what admin confirmed (scheduled_at).
  preferred_date: string | null;
  preferred_time: string | null;
  scheduled_at: string | null;
  assigned_at: string | null;
  status: CallStatus;
  update_url: string;
};

type Counts = { upcoming: number; completed: number };

type Filter = "upcoming" | "completed" | "all";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "all", label: "All" },
];

const STATUS_LABEL: Record<CallStatus, string> = {
  assigned: "Upcoming",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_TONE: Record<CallStatus, "green" | "gold" | "red" | "gray" | "blue"> = {
  assigned: "blue",
  completed: "green",
  cancelled: "red",
};

function tint(hex: string, alpha: number): string {
  const bigint = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${bigint & 255}, ${alpha})`;
}

function formatDateTime(value: string | null): string {
  if (!value) return "Time to be confirmed";
  return new Date(value).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  // preferred_date is a plain Y-m-d; read it as local so it can't slip a day.
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function isOverdue(call: CallRow): boolean {
  return call.status === "assigned" && !!call.scheduled_at && new Date(call.scheduled_at).getTime() < Date.now();
}

function CallCard({ call }: { call: CallRow }) {
  const [busy, setBusy] = useState(false);
  const overdue = isOverdue(call);

  function setStatus(status: "completed" | "assigned") {
    setBusy(true);
    router.patch(call.update_url, { status }, { preserveScroll: true, onFinish: () => setBusy(false) });
  }

  const asked = [formatDate(call.preferred_date), call.preferred_time].filter(Boolean).join(" · ");

  return (
    <div title={call.status === "assigned" ? "Open call" : undefined} className={`rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5 ${call.status === "assigned" ? "border-[#B3401F]/30! hover:border-[#B3401F]/30! shadow-[inset_4px_0_0_#B3401F]" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ background: tint("#373461", 0.12) }}
          >
            <PhoneCall size={16} style={{ color: "#373461" }} />
          </span>
          <div className="min-w-0">
            <div className="break-words text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{call.name}</div>
            <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/40">{call.reference}</div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {overdue && <StatusBadge label="Overdue" tone="red" />}
          <StatusBadge label={STATUS_LABEL[call.status]} tone={STATUS_TONE[call.status]} />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 text-[12.5px] text-[#0A1F1C]/80">
        <CalendarClock size={14} className="shrink-0 text-[#373461]" />
        <span className={call.scheduled_at ? "font-medium" : "text-[#8A6D1D]"}>{formatDateTime(call.scheduled_at)}</span>
      </div>
      {asked && (
        <div className="mt-1 flex items-center gap-2 text-[11.5px] text-[#0A1F1C]/45">
          <Clock size={13} className="shrink-0" /> They asked for {asked}
        </div>
      )}

      {(call.email || call.phone) && (
        <div className="mt-3 flex flex-col gap-1.5 border-t border-[#0A1F1C]/8 pt-3 text-[12.5px] text-[#0A1F1C]/70 sm:flex-row sm:flex-wrap sm:gap-x-5">
          {call.phone && (
            <a href={`tel:${call.phone}`} className="flex items-center gap-2 hover:text-[#373461]">
              <Phone size={13} className="shrink-0 text-[#373461]" /> {call.phone}
            </a>
          )}
          {call.email && (
            <a href={`mailto:${call.email}`} className="flex items-center gap-2 break-all hover:text-[#373461]">
              <Mail size={13} className="shrink-0 text-[#373461]" /> {call.email}
            </a>
          )}
        </div>
      )}

      {(call.topic || call.notes) && (
        <div className="mt-3 space-y-2 rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-2.5 text-[12.5px] leading-snug">
          {call.topic && (
            <div>
              <div className="text-[11px] text-[#0A1F1C]/40">Topic</div>
              <div className="break-words text-[#0A1F1C]">{call.topic}</div>
            </div>
          )}
          {call.notes && (
            <div>
              <div className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/40">
                <StickyNote size={11} /> Notes
              </div>
              <div className="whitespace-pre-line break-words text-[#0A1F1C]">{call.notes}</div>
            </div>
          )}
        </div>
      )}

      {call.status === "assigned" && (
        <button
          onClick={() => setStatus("completed")}
          disabled={busy}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#373461] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#2C2A50] disabled:opacity-50 sm:w-auto"
        >
          <CheckCircle2 size={14} /> Mark as done
        </button>
      )}
      {call.status === "completed" && (
        <button
          onClick={() => setStatus("assigned")}
          disabled={busy}
          className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#373461] hover:underline disabled:opacity-50"
        >
          <RotateCcw size={12} /> Not done yet — move back to upcoming
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------
export default function AdvisorCalls({ calls = [], counts = { upcoming: 0, completed: 0 } }: { calls?: CallRow[]; counts?: Counts }) {
  const [filter, setFilter] = useState<Filter>("upcoming");

  const overdueCount = calls.filter(isOverdue).length;
  const visible = calls.filter((c) =>
    filter === "all" ? true : filter === "upcoming" ? c.status === "assigned" : c.status === "completed"
  );

  const kpis = [
    { icon: PhoneCall, label: "Upcoming calls", value: counts.upcoming, accent: "#373461" },
    { icon: AlertTriangle, label: "Overdue", value: overdueCount, accent: overdueCount > 0 ? "#B3401F" : "#0B6E4F" },
    { icon: CheckCircle2, label: "Completed", value: counts.completed, accent: "#0B6E4F" },
  ];

  return (
    <>
      <Head title="My Calls" />

      <div className="mb-4 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Calls</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Calls admin has booked with you. Mark each one done after you&apos;ve spoken to the client.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2.5 md:mb-5 md:gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
              <div className="flex items-center gap-2.5 md:gap-3">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl md:h-9 md:w-9"
                  style={{ background: tint(k.accent, 0.12) }}
                >
                  <Icon size={16} style={{ color: k.accent }} />
                </span>
                <div className="min-w-0">
                  <div className="text-lg font-semibold leading-none text-[#0A1F1C] md:text-[22px]">{k.value}</div>
                  <div className="mt-1 truncate text-[11px] text-[#0A1F1C]/45 md:text-[12px]">{k.label}</div>
                </div>
              </div>
              <div
                className="-mx-3 -mb-3 mt-3 h-1 md:-mx-4 md:-mb-4"
                style={{ background: `linear-gradient(90deg, ${k.accent}, ${tint(k.accent, 0.15)})` }}
              />
            </div>
          );
        })}
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
              filter === f.key ? "bg-[#373461] text-white" : "bg-[#0A1F1C]/[0.05] text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/[0.09]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#0A1F1C]/12 bg-white px-4 py-10 text-center">
          <PhoneCall size={20} className="text-[#0A1F1C]/30" />
          <div className="text-[13px] font-medium text-[#0A1F1C]/70">
            {filter === "upcoming" ? "No upcoming calls" : filter === "completed" ? "No completed calls yet" : "No calls yet"}
          </div>
          <div className="text-[12px] text-[#0A1F1C]/40">When admin books a call with you, it will show up here.</div>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((c) => (
            <CallCard key={c.id} call={c} />
          ))}
        </div>
      )}
    </>
  );
}

AdvisorCalls.layout = {
  breadcrumbs: [{ title: "My calls", href: "/admin/my-calls" }],
};
