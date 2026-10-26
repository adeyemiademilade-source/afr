import { Head, Link, usePage } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import {
  Briefcase,
  CheckCircle2,
  FileSearch,
  Gauge,
  ShieldAlert,
  AlertTriangle,
  ArrowUpRight,
  CircleCheck,
  ClipboardCheck,
  Building2,
  IdCard,
  FileText,
  Phone,
  PhoneCall,
  CalendarClock,
} from "lucide-react";

// ---------------------------------------------------------------------
// Types — mirror App\Http\Controllers\Admin\AdvisorDashboardController::index().
// ---------------------------------------------------------------------
type ModuleLink = { label: string; description: string | null; route: string };

interface AdvisorInfo {
  title: string | null;
  department: string | null;
  verification_status: "pending" | "verified" | "rejected";
  max_cases: number;
  profile_complete: boolean;
}

interface Kpis {
  open_cases: number;
  total_cases: number;
  completed_cases: number;
  documents_to_review: number;
  max_cases: number;
}

interface SlaHealth {
  total: number;
  on_track: number;
  at_risk: number;
  breached: number;
}

interface CaseStatusRow {
  status: string;
  label: string;
  count: number;
}

interface Attention {
  sla_breached: number;
  sla_at_risk: number;
  documents_to_review: number;
  awaiting_documents: number;
  calls_overdue: number;
}

interface CallsSummary {
  upcoming: number;
  overdue: number;
  next: { id: number; name: string; topic: string | null; scheduled_at: string | null }[];
}

interface RecentCase {
  key: string;
  kind: "engagement" | "order";
  url: string;
  id: number;
  reference: string;
  client_name: string | null;
  service_name: string | null;
  status: "pending_payment" | "in_progress" | "completed" | "cancelled";
  sla_status: "on_track" | "at_risk" | "breached" | null;
  documents_required: number;
  documents_uploaded: number;
  created_at: string | null;
}

interface AdvisorDashboardProps {
  advisor: AdvisorInfo | null;
  kpis: Kpis;
  slaHealth: SlaHealth;
  casesByStatus: CaseStatusRow[];
  attention: Attention;
  calls: CallsSummary;
  recentCases: RecentCase[];
  modules: ModuleLink[];
}

// ---------------------------------------------------------------------
// Helpers + palette (same colours as the admin dashboard)
// ---------------------------------------------------------------------
const CHART_PALETTE = ["#373461", "#1D4ED8", "#0B6E4F", "#C9A227", "#B3401F", "#8A6D1D"];

const STATUS_TONE: Record<string, "green" | "gold" | "red" | "gray" | "blue"> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_COLOR: Record<string, string> = {
  pending_payment: "#C9A227",
  in_progress: "#1D4ED8",
  completed: "#0B6E4F",
  cancelled: "#B3401F",
};

const SLA_TONE: Record<string, "green" | "gold" | "red"> = {
  on_track: "green",
  at_risk: "gold",
  breached: "red",
};

const SLA_LABEL: Record<string, string> = {
  on_track: "On track",
  at_risk: "At risk",
  breached: "Breached",
};

function tint(hex: string, alpha: number): string {
  const bigint = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${bigint & 255}, ${alpha})`;
}

function formatCallTime(value: string | null): string {
  if (!value) return "Time to be confirmed";
  return new Date(value).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ---------------------------------------------------------------------
// Presentational building blocks (match admin/dashboard.tsx)
// ---------------------------------------------------------------------
function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5 ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-2 md:mb-4 md:gap-3">
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{title}</div>
          {subtitle && <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/45 md:text-[12px]">{subtitle}</div>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sublabel,
  accent = "#373461",
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sublabel?: string;
  accent?: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-5">
      <span
        className="flex h-8 w-8 items-center justify-center rounded-xl md:h-9 md:w-9"
        style={{ background: tint(accent, 0.12) }}
      >
        <Icon size={16} style={{ color: accent }} />
      </span>
      <div className="mt-2 truncate text-lg font-semibold text-[#0A1F1C] md:mt-3 md:text-[22px]">{value}</div>
      <div className="mt-0.5 text-[11px] leading-snug text-[#0A1F1C]/45 md:text-[12px]">{label}</div>
      {sublabel && (
        <div className="mt-1.5 line-clamp-2 text-[10.5px] leading-snug text-[#0A1F1C]/35 md:mt-2 md:text-[11px]">
          {sublabel}
        </div>
      )}
      <div
        className="-mx-3 -mb-3 mt-3 h-1 md:-mx-5 md:-mb-5 md:mt-4"
        style={{ background: `linear-gradient(90deg, ${accent}, ${tint(accent, 0.15)})` }}
      />
    </div>
  );
}

/** Generic SVG donut — same implementation as the admin dashboard. */
function Donut({
  segments,
  size = 120,
  thickness = 14,
  centerValue,
  centerLabel,
}: {
  segments: { value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerValue?: string;
  centerLabel?: string;
}) {
  const total = Math.max(1, segments.reduce((sum, s) => sum + s.value, 0));
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#0A1F1C0F" strokeWidth={thickness} />
        {segments.map((seg, i) => {
          const dash = (seg.value / total) * circumference;
          const circle = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={thickness}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
            />
          );
          offset += dash;
          return circle;
        })}
      </g>
      {(centerValue || centerLabel) && (
        <g>
          {centerValue && (
            <text x="50%" y="47%" textAnchor="middle" dominantBaseline="middle" fill="#0A1F1C" style={{ fontSize: size * 0.18, fontWeight: 700 }}>
              {centerValue}
            </text>
          )}
          {centerLabel && (
            <text x="50%" y="66%" textAnchor="middle" dominantBaseline="middle" fill="#0A1F1C" fillOpacity={0.45} style={{ fontSize: size * 0.09 }}>
              {centerLabel}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

function AttentionRow({
  label,
  count,
  href,
  tone = "red",
}: {
  label: string;
  count: number;
  href: string;
  tone?: "red" | "gold";
}) {
  if (count <= 0) return null;
  const palette = tone === "red" ? { bg: "#FBEEE9", color: "#B3401F" } : { bg: "#FBF3E1", color: "#8A6D1D" };

  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 transition hover:bg-[#0A1F1C]/[0.03] md:px-3"
    >
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[12px] font-bold"
          style={{ background: palette.bg, color: palette.color }}
        >
          {count}
        </span>
        <span className="min-w-0 text-[12.5px] font-medium leading-snug text-[#0A1F1C]/75 md:text-[13px]">{label}</span>
      </div>
      <ArrowUpRight size={14} className="text-[#0A1F1C]/30" />
    </Link>
  );
}

// ---------------------------------------------------------------------
// Page — every prop defaults to zero/empty so the page can never throw
// (same defensive approach as admin/dashboard.tsx).
// ---------------------------------------------------------------------
const DEFAULT_KPIS: Kpis = { open_cases: 0, total_cases: 0, completed_cases: 0, documents_to_review: 0, max_cases: 0 };
const DEFAULT_SLA: SlaHealth = { total: 0, on_track: 0, at_risk: 0, breached: 0 };
const DEFAULT_ATTENTION: Attention = { sla_breached: 0, sla_at_risk: 0, documents_to_review: 0, awaiting_documents: 0, calls_overdue: 0 };
const DEFAULT_CALLS: CallsSummary = { upcoming: 0, overdue: 0, next: [] };

export default function AdvisorDashboard(props: Partial<AdvisorDashboardProps>) {
  const { auth } = usePage().props as any;
  const firstName = (auth?.user?.name || "").split(" ")[0];

  const advisor = props.advisor ?? null;
  const kpis: Kpis = { ...DEFAULT_KPIS, ...props.kpis };
  const slaHealth: SlaHealth = { ...DEFAULT_SLA, ...props.slaHealth };
  const attention: Attention = { ...DEFAULT_ATTENTION, ...props.attention };
  const calls: CallsSummary = { ...DEFAULT_CALLS, ...props.calls };
  const casesByStatus = props.casesByStatus ?? [];
  const recentCases = props.recentCases ?? [];
  const modules = props.modules ?? [];

  const casesHref = route("admin.advisor.cases.index");
  const profileHref = route("admin.advisor.profile.edit");
  // Plain path on purpose: ziggy.js is a generated file that doesn't know the
  // new route until `php artisan ziggy:generate` is re-run, and route() would throw.
  const callsHref = "/admin/my-calls";

  const attentionItems: Array<{ label: string; count: number; href: string; tone?: "red" | "gold" }> = [
    { label: "Cases past their SLA", count: attention.sla_breached, href: casesHref, tone: "red" },
    { label: "Cases at risk of breaching SLA", count: attention.sla_at_risk, href: casesHref, tone: "gold" },
    { label: "Documents waiting for your review", count: attention.documents_to_review, href: casesHref, tone: "gold" },
    { label: "Cases still missing client documents", count: attention.awaiting_documents, href: casesHref, tone: "gold" },
    { label: "Calls past their scheduled time", count: attention.calls_overdue, href: callsHref, tone: "red" },
  ];
  const attentionTotal = attentionItems.reduce((sum, item) => sum + item.count, 0);

  const capacity = kpis.max_cases > 0 ? Math.min(100, Math.round((kpis.open_cases / kpis.max_cases) * 100)) : 0;
  const capacityColor = capacity >= 90 ? "#B3401F" : capacity >= 70 ? "#C9A227" : "#0B6E4F";

  const profileNeedsWork = advisor && (!advisor.profile_complete || advisor.verification_status !== "verified");
  const profileMessage = !advisor
    ? null
    : advisor.verification_status === "rejected"
      ? "Your profile was not approved. Update it and resubmit for review."
      : advisor.verification_status === "pending" && advisor.profile_complete
        ? "Your profile is awaiting admin verification."
        : "Complete your profile — title, department, location, bio, photo and your CV/certification — so admin can verify you.";

  return (
    <>
      <Head title="Advisor Dashboard" />

      <div className="mb-3 flex flex-col gap-0.5 md:mb-6 md:gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">
            Welcome back{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Here&apos;s where your cases stand today.
          </p>
        </div>
        <div className="text-[11.5px] text-[#0A1F1C]/40 md:text-[12.5px]">
          {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </div>
      </div>

      {/* Agent account admin hasn't added as an advisor yet */}
      {!advisor && (
        <div className="mb-4 flex items-center gap-2.5 rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[12.5px] font-medium text-[#8A6D1D] md:mb-5 md:text-[13px]">
          <IdCard size={16} className="shrink-0" />
          Your advisor account is being set up by admin. You'll be asked to complete your profile once it's ready.
        </div>
      )}

      {/* Profile / verification nudge */}
      {profileNeedsWork && profileMessage && (
        <Link
          href={profileHref}
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[12.5px] font-medium text-[#8A6D1D] transition hover:brightness-95 md:mb-5 md:text-[13px]"
        >
          <span className="flex items-center gap-2.5">
            <IdCard size={16} className="shrink-0" />
            {profileMessage}
          </span>
          <ArrowUpRight size={14} className="shrink-0" />
        </Link>
      )}

      {/* KPI row */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <KpiCard
          icon={Briefcase}
          label="Open cases"
          value={String(kpis.open_cases)}
          sublabel={`${kpis.total_cases} assigned in total`}
          accent="#373461"
        />
        <KpiCard
          icon={Gauge}
          label="Caseload capacity"
          value={kpis.max_cases > 0 ? `${capacity}%` : "—"}
          sublabel={kpis.max_cases > 0 ? `${kpis.open_cases} of ${kpis.max_cases} cases` : "No case limit set"}
          accent={capacityColor}
        />
        <KpiCard
          icon={FileSearch}
          label="Documents to review"
          value={String(kpis.documents_to_review)}
          sublabel="Uploaded by clients, awaiting approval"
          accent="#C9A227"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Cases resolved"
          value={String(kpis.completed_cases)}
          sublabel="All service orders completed"
          accent="#0B6E4F"
        />
      </div>

      {/* Attention + SLA health */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-3">
        <SectionCard
          title="Needs attention"
          subtitle={attentionTotal > 0 ? `${attentionTotal} item${attentionTotal === 1 ? "" : "s"} to review` : undefined}
          className="lg:col-span-1"
        >
          {attentionTotal === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl bg-[#EAE9F4]/60 px-3 py-3 text-[13px] font-medium text-[#373461]">
              <CircleCheck size={16} />
              All caught up — nothing waiting on you.
            </div>
          ) : (
            <div className="-mx-1 space-y-0.5">
              {attentionItems.map((item) => (
                <AttentionRow key={item.label} {...item} />
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="SLA health"
          subtitle="Your open cases"
          className="lg:col-span-2"
          action={
            <Link href={casesHref} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          <div className="flex flex-col items-center gap-3 min-[420px]:flex-row min-[420px]:gap-5">
            <Donut
              segments={
                slaHealth.total > 0
                  ? [
                      { value: slaHealth.on_track, color: "#0B6E4F" },
                      { value: slaHealth.at_risk, color: "#C9A227" },
                      { value: slaHealth.breached, color: "#B3401F" },
                    ].filter((s) => s.value > 0)
                  : [{ value: 1, color: "#0A1F1C0F" }]
              }
              size={96}
              thickness={12}
              centerValue={String(slaHealth.total)}
              centerLabel="open"
            />
            <div className="grid w-full flex-1 grid-cols-3 gap-2 md:gap-2.5">
              {[
                { label: "On track", value: slaHealth.on_track, icon: Building2, color: "#0B6E4F" },
                { label: "At risk", value: slaHealth.at_risk, icon: AlertTriangle, color: "#C9A227" },
                { label: "Breached", value: slaHealth.breached, icon: ShieldAlert, color: "#B3401F" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl px-2.5 py-2.5" style={{ background: tint(stat.color, 0.08) }}>
                  <stat.icon size={13} style={{ color: stat.color }} />
                  <div className="mt-1.5 text-[15px] font-semibold text-[#0A1F1C]">{stat.value}</div>
                  <div className="text-[10.5px] text-[#0A1F1C]/50">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Upcoming calls */}
      <SectionCard
        title="Upcoming calls"
        subtitle={
          calls.upcoming > 0
            ? `${calls.upcoming} call${calls.upcoming === 1 ? "" : "s"} booked with you${calls.overdue > 0 ? ` · ${calls.overdue} overdue` : ""}`
            : "Calls admin books with you will show up here"
        }
        className="mb-4 md:mb-5"
        action={
          <Link href={callsHref} className="text-[12px] font-semibold text-[#373461] hover:underline">
            View all
          </Link>
        }
      >
        {calls.next.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-3 text-[12.5px] text-[#0A1F1C]/45">
            <PhoneCall size={15} /> No upcoming calls.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-3">
            {calls.next.map((call) => {
              const overdue = !!call.scheduled_at && new Date(call.scheduled_at).getTime() < Date.now();
              const accent = overdue ? "#B3401F" : "#373461";
              return (
                <Link
                  key={call.id}
                  href={callsHref}
                  className="flex items-start gap-2.5 rounded-xl border border-[#0A1F1C]/8 p-3 transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: tint(accent, 0.12) }}
                  >
                    <PhoneCall size={14} style={{ color: accent }} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-[#0A1F1C]">{call.name}</span>
                    <span
                      className="mt-0.5 flex items-center gap-1 text-[11.5px]"
                      style={{ color: overdue ? "#B3401F" : call.scheduled_at ? "#0A1F1Cb3" : "#8A6D1D" }}
                    >
                      <CalendarClock size={12} className="shrink-0" />
                      {formatCallTime(call.scheduled_at)}
                      {overdue && " · overdue"}
                    </span>
                    {call.topic && <span className="mt-0.5 block truncate text-[11px] text-[#0A1F1C]/40">{call.topic}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Cases by status + recent cases */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-3">
        <SectionCard title="Cases by status" subtitle={`${kpis.total_cases} assigned in total`} className="lg:col-span-1">
          <div className="flex flex-col items-center gap-4">
            <Donut
              segments={
                casesByStatus.some((r) => r.count > 0)
                  ? casesByStatus.filter((r) => r.count > 0).map((r) => ({ value: r.count, color: STATUS_COLOR[r.status] ?? "#373461" }))
                  : [{ value: 1, color: "#0A1F1C0F" }]
              }
              centerValue={String(kpis.total_cases)}
              centerLabel="cases"
            />
            <div className="w-full space-y-2.5">
              {casesByStatus.map((row) => (
                <div key={row.status} className="flex items-center justify-between text-[12.5px]">
                  <span className="flex items-center gap-2 font-medium text-[#0A1F1C]/70">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLOR[row.status] ?? "#373461" }} />
                    {row.label}
                  </span>
                  <span className="font-semibold text-[#0A1F1C]">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Recent cases"
          subtitle="Most recently assigned to you"
          className="lg:col-span-2"
          action={
            <Link href={casesHref} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          {recentCases.length === 0 ? (
            <div className="text-[12.5px] text-[#0A1F1C]/40">No cases assigned yet.</div>
          ) : (
            <div className="space-y-1">
              {recentCases.map((c) => (
                <Link
                  key={c.key}
                  href={c.url}
                  className="flex items-center justify-between gap-2 rounded-xl px-1 py-2.5 hover:bg-[#0A1F1C]/[0.03] md:gap-3 md:px-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{c.client_name ?? c.reference}</div>
                    <div className="truncate text-[11.5px] text-[#0A1F1C]/45">
                      {c.service_name ?? "—"} · {c.reference} · {formatDate(c.created_at)}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="flex items-center gap-1 text-[11.5px] text-[#0A1F1C]/50">
                      <FileText size={11} />
                      {c.documents_uploaded}/{c.documents_required}
                    </span>
                    <div className="flex items-center gap-1">
                      {c.sla_status && c.status !== "completed" && c.status !== "cancelled" && (
                        <StatusBadge label={SLA_LABEL[c.sla_status] ?? c.sla_status} tone={SLA_TONE[c.sla_status] ?? "gray"} />
                      )}
                      <StatusBadge label={STATUS_LABEL[c.status] ?? c.status} tone={STATUS_TONE[c.status] ?? "gray"} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Quick links */}
      <SectionCard title="Quick links" subtitle="Jump into your tools">
        <div className="grid grid-cols-2 gap-2.5 md:gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: "My Cases", description: "Work your assigned cases", href: casesHref, icon: Briefcase },
            { label: "My Calls", description: "Calls booked with you", href: callsHref, icon: Phone },
            { label: "My Profile", description: "Title, bio, photo", href: profileHref, icon: IdCard },
            ...modules.map((m) => ({
              label: m.label,
              description: m.description,
              href: route(m.route),
              icon: ClipboardCheck,
            })),
          ].map((card, i) => {
            const Icon = card.icon;
            const color = CHART_PALETTE[i % CHART_PALETTE.length];
            return (
              <Link
                key={card.href + card.label}
                href={card.href}
                className="flex flex-col items-start gap-2 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 transition md:gap-3 md:p-4 hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: tint(color, 0.12) }}>
                  <Icon size={17} style={{ color }} />
                </span>
                <span>
                  <span className="block text-[12.5px] font-semibold leading-snug text-[#0A1F1C] md:text-[13.5px]">{card.label}</span>
                  {card.description && (
                    <span className="mt-0.5 block text-[11px] leading-snug text-[#0A1F1C]/45">{card.description}</span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </SectionCard>
    </>
  );
}

AdvisorDashboard.layout = {
  breadcrumbs: [{ title: "Dashboard", href: "/admin/agent" }],
};