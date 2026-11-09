import { Head, Link, usePage } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import {
  Briefcase,
  FileSearch,
  Wallet,
  Banknote,
  ArrowUpRight,
  CircleCheck,
  ClipboardCheck,
  IdCard,
  Landmark,
  ReceiptText,
  FileClock,
  FileCheck2,
  FileX2,
  FilePlus2,
} from "lucide-react";

// ---------------------------------------------------------------------
// Types — mirror App\Http\Controllers\Admin\VendorDashboardController::index().
// ---------------------------------------------------------------------
type ModuleLink = { label: string; description: string | null; route: string };

interface VendorInfo {
  name: string;
  category: string | null;
  verification_status: "pending" | "under_review" | "active" | "suspended" | "rejected";
  suspension_reason?: string | null;
  agreement_needed?: boolean;
  verification_notes: string | null;
  profile_complete: boolean;
  has_bank_details: boolean;
}

interface Kpis {
  open_jobs: number;
  total_jobs: number;
  completed_jobs: number;
  in_review_count: number;
  in_review_amount: number;
  outstanding_amount: number;
  paid_amount: number;
}

interface PipelineRow {
  status: "draft" | "submitted" | "approved" | "returned";
  label: string;
  count: number;
  amount: number;
}

interface JobStatusRow {
  status: string;
  label: string;
  count: number;
}

interface Attention {
  invoices_returned: number;
  payments_to_confirm: number;
  invoices_needed: number;
  not_started: number;
  to_respond: number;
}

interface RecentJob {
  key: string;
  id: number;
  url: string;
  reference: string;
  type_label: string;
  client_name: string | null;
  service_name: string | null;
  status: "pending" | "in_progress" | "completed" | "on_hold";
  invoice_status: "draft" | "submitted" | "approved" | "returned";
  quoted_amount: number | null;
  action: "respond" | "invoice_returned" | "confirm_payment" | "invoice_needed" | "not_started" | null;
  created_at: string | null;
}

interface RecentPayment {
  id: number;
  reference: string | null;
  amount: number;
  paid_at: string | null;
  confirmation_status: "pending" | "confirmed" | "disputed";
  job_reference: string | null;
}

interface VendorDashboardProps {
  vendor: VendorInfo | null;
  kpis: Kpis;
  invoicePipeline: PipelineRow[];
  jobsByStatus: JobStatusRow[];
  attention: Attention;
  recentJobs: RecentJob[];
  recentPayments: RecentPayment[];
  modules: ModuleLink[];
}

// ---------------------------------------------------------------------
// Helpers + palette (same colours as the admin / advisor dashboards)
// ---------------------------------------------------------------------
const CHART_PALETTE = ["#373461", "#1D4ED8", "#0B6E4F", "#C9A227", "#B3401F", "#8A6D1D"];

type Tone = "green" | "gold" | "red" | "gray" | "blue";

const JOB_TONE: Record<string, Tone> = { pending: "gray", in_progress: "blue", completed: "green", on_hold: "red" };
const JOB_LABEL: Record<string, string> = {
  pending: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  on_hold: "On hold",
};
const JOB_COLOR: Record<string, string> = {
  pending: "#9AA5A3",
  in_progress: "#1D4ED8",
  on_hold: "#B3401F",
  completed: "#0B6E4F",
};

const ACTION_LABEL: Record<string, string> = {
  invoice_returned: "Invoice returned",
  confirm_payment: "Confirm payment",
  invoice_needed: "Invoice needed",
  not_started: "New job",
};
const ACTION_TONE: Record<string, Tone> = {
  invoice_returned: "red",
  confirm_payment: "gold",
  invoice_needed: "gold",
  not_started: "blue",
};

const CONFIRMATION_LABEL: Record<string, string> = {
  pending: "Awaiting your confirmation",
  confirmed: "Confirmed",
  disputed: "Issue raised",
};
const CONFIRMATION_TONE: Record<string, Tone> = { pending: "gold", confirmed: "green", disputed: "red" };

function tint(hex: string, alpha: number): string {
  const bigint = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${bigint & 255}, ${alpha})`;
}

function money(value: number | null | undefined): string {
  return `₦${Number(value ?? 0).toLocaleString()}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ---------------------------------------------------------------------
// Presentational building blocks (match admin/dashboard.tsx + advisor.tsx)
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

/** Generic SVG donut — same implementation as the admin / advisor dashboards. */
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
// (same defensive approach as admin/dashboard.tsx and advisor.tsx).
// ---------------------------------------------------------------------
const DEFAULT_KPIS: Kpis = {
  open_jobs: 0,
  total_jobs: 0,
  completed_jobs: 0,
  in_review_count: 0,
  in_review_amount: 0,
  outstanding_amount: 0,
  paid_amount: 0,
};
const DEFAULT_ATTENTION: Attention = {
  invoices_returned: 0,
  payments_to_confirm: 0,
  invoices_needed: 0,
  not_started: 0,
  to_respond: 0,
};

const PIPELINE_ICON: Record<string, React.ElementType> = {
  draft: FilePlus2,
  submitted: FileClock,
  approved: FileCheck2,
  returned: FileX2,
};
const PIPELINE_COLOR: Record<string, string> = {
  draft: "#9AA5A3",
  submitted: "#C9A227",
  approved: "#0B6E4F",
  returned: "#B3401F",
};

export default function VendorDashboard(props: Partial<VendorDashboardProps>) {
  const { auth } = usePage().props as any;
  const firstName = (auth?.user?.name || "").split(" ")[0];

  const vendor = props.vendor ?? null;
  const kpis: Kpis = { ...DEFAULT_KPIS, ...props.kpis };
  const attention: Attention = { ...DEFAULT_ATTENTION, ...props.attention };
  const invoicePipeline = props.invoicePipeline ?? [];
  const jobsByStatus = props.jobsByStatus ?? [];
  const recentJobs = props.recentJobs ?? [];
  const recentPayments = props.recentPayments ?? [];
  const modules = props.modules ?? [];

  const jobsHref = route("admin.vendor.jobs.index");
  const profileHref = route("admin.vendor.profile.edit");
  // Plain path on purpose: ziggy.js is generated and doesn't know this route
  // until `php artisan ziggy:generate` is re-run, and route() would throw.
  const paymentsHref = "/admin/my-payments";

  const attentionItems: Array<{ label: string; count: number; href: string; tone?: "red" | "gold" }> = [
    { label: "New assignments to accept or decline", count: attention.to_respond, href: `${jobsHref}?sort=action`, tone: "red" },
    { label: "Invoices returned for changes", count: attention.invoices_returned, href: `${jobsHref}?sort=action`, tone: "red" },
    { label: "Payments waiting for your confirmation", count: attention.payments_to_confirm, href: paymentsHref, tone: "gold" },
    { label: "Jobs waiting for your invoice", count: attention.invoices_needed, href: `${jobsHref}?sort=action`, tone: "gold" },
    { label: "New jobs you haven't started", count: attention.not_started, href: `${jobsHref}?status=pending`, tone: "gold" },
  ];
  const attentionTotal = attentionItems.reduce((sum, item) => sum + item.count, 0);

  const pipelineTotal = invoicePipeline.reduce((sum, r) => sum + r.count, 0);

  const profileNeedsWork = vendor && (!vendor.profile_complete || vendor.verification_status !== "active" || vendor.agreement_needed);
  const profileMessage = !vendor
    ? null
    : vendor.verification_status === "rejected"
      ? "Your profile needs changes. Update it and resubmit for review."
      : vendor.verification_status === "suspended"
        ? `You're suspended from new assignments${vendor.suspension_reason ? `: ${vendor.suspension_reason}` : "."}`
        : vendor.agreement_needed
          ? "Your documents are verified — accept the partnership agreement so we can activate you."
          : vendor.verification_status === "under_review"
            ? "We're verifying your documents — you can be assigned work once you're activated."
            : vendor.verification_status === "pending" && vendor.profile_complete
              ? "Your registration is awaiting review — you can be assigned work once you're activated."
              : "Complete your profile — contact details, address and your CV/certification — so admin can verify you.";

  return (
    <>
      <Head title="Vendor Dashboard" />

      <div className="mb-3 flex flex-col gap-0.5 md:mb-6 md:gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">
            Welcome back{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Here&apos;s where your jobs and payments stand today.
          </p>
        </div>
        <div className="text-[11.5px] text-[#0A1F1C]/40 md:text-[12.5px]">
          {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </div>
      </div>

      {/* Profile / verification + payout nudges */}
      {profileNeedsWork && profileMessage && (
        <Link
          href={profileHref}
          className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[12.5px] font-medium text-[#8A6D1D] transition hover:brightness-95 md:mb-4 md:text-[13px]"
        >
          <span className="flex items-center gap-2.5">
            <IdCard size={16} className="shrink-0" />
            <span>
              {profileMessage}
              {vendor?.verification_status === "rejected" && vendor.verification_notes && (
                <span className="mt-0.5 block font-normal opacity-80">Admin note: {vendor.verification_notes}</span>
              )}
            </span>
          </span>
          <ArrowUpRight size={14} className="shrink-0" />
        </Link>
      )}
      {vendor && !vendor.has_bank_details && (
        <Link
          href={profileHref}
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[12.5px] font-medium text-[#8A6D1D] transition hover:brightness-95 md:mb-5 md:text-[13px]"
        >
          <span className="flex items-center gap-2.5">
            <Landmark size={16} className="shrink-0" />
            Add your bank details so admin knows where to pay you.
          </span>
          <ArrowUpRight size={14} className="shrink-0" />
        </Link>
      )}

      {/* KPI row */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <KpiCard
          icon={Briefcase}
          label="Open jobs"
          value={String(kpis.open_jobs)}
          sublabel={`${kpis.total_jobs} assigned in total`}
          accent="#373461"
        />
        <KpiCard
          icon={FileSearch}
          label="Invoices in review"
          value={money(kpis.in_review_amount)}
          sublabel={`${kpis.in_review_count} invoice${kpis.in_review_count === 1 ? "" : "s"} awaiting admin approval`}
          accent="#C9A227"
        />
        <KpiCard
          icon={Wallet}
          label="Outstanding balance"
          value={money(kpis.outstanding_amount)}
          sublabel="Approved invoices not yet fully paid"
          accent={kpis.outstanding_amount > 0 ? "#1D4ED8" : "#0B6E4F"}
        />
        <KpiCard
          icon={Banknote}
          label="Paid to date"
          value={money(kpis.paid_amount)}
          sublabel={`${kpis.completed_jobs} job${kpis.completed_jobs === 1 ? "" : "s"} completed`}
          accent="#0B6E4F"
        />
      </div>

      {/* Attention + invoice pipeline */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-3">
        <SectionCard
          title="Needs attention"
          subtitle={attentionTotal > 0 ? `${attentionTotal} item${attentionTotal === 1 ? "" : "s"} to deal with` : undefined}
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
          title="Invoice pipeline"
          subtitle="Where each of your jobs stands with billing"
          className="lg:col-span-2"
          action={
            <Link href={paymentsHref} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View payments
            </Link>
          }
        >
          <div className="flex flex-col items-center gap-3 min-[420px]:flex-row min-[420px]:gap-5">
            <Donut
              segments={
                pipelineTotal > 0
                  ? invoicePipeline.filter((r) => r.count > 0).map((r) => ({ value: r.count, color: PIPELINE_COLOR[r.status] ?? "#373461" }))
                  : [{ value: 1, color: "#0A1F1C0F" }]
              }
              size={96}
              thickness={12}
              centerValue={String(pipelineTotal)}
              centerLabel="jobs"
            />
            <div className="grid w-full flex-1 grid-cols-2 gap-2 md:gap-2.5 xl:grid-cols-4">
              {invoicePipeline.map((row) => {
                const Icon = PIPELINE_ICON[row.status] ?? ReceiptText;
                const color = PIPELINE_COLOR[row.status] ?? "#373461";
                return (
                  <div key={row.status} className="rounded-xl px-2.5 py-2.5" style={{ background: tint(color, 0.08) }}>
                    <Icon size={13} style={{ color }} />
                    <div className="mt-1.5 text-[15px] font-semibold text-[#0A1F1C]">{row.count}</div>
                    <div className="text-[10.5px] text-[#0A1F1C]/50">{row.label}</div>
                    {row.status !== "draft" && row.count > 0 && (
                      <div className="mt-0.5 truncate text-[10.5px] text-[#0A1F1C]/40">{money(row.amount)}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Recent payments */}
      <SectionCard
        title="Recent payments"
        subtitle={
          attention.payments_to_confirm > 0
            ? `${attention.payments_to_confirm} waiting for you to confirm receipt`
            : "Payments admin records against your invoices show up here"
        }
        className="mb-4 md:mb-5"
        action={
          <Link href={paymentsHref} className="text-[12px] font-semibold text-[#373461] hover:underline">
            View all
          </Link>
        }
      >
        {recentPayments.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-3 text-[12.5px] text-[#0A1F1C]/45">
            <Banknote size={15} /> No payments yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3 xl:grid-cols-4">
            {recentPayments.map((p) => {
              const pending = p.confirmation_status === "pending";
              const accent = pending ? "#C9A227" : p.confirmation_status === "disputed" ? "#B3401F" : "#0B6E4F";
              return (
                <Link
                  key={p.id}
                  href={paymentsHref}
                  className="flex items-start gap-2.5 rounded-xl border border-[#0A1F1C]/8 p-3 transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: tint(accent, 0.12) }}
                  >
                    <Banknote size={14} style={{ color: accent }} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-[#0A1F1C]">{money(p.amount)}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-[#0A1F1C]/50">
                      {[p.job_reference, formatDate(p.paid_at)].filter(Boolean).join(" · ")}
                    </span>
                    <span className="mt-1 block">
                      <StatusBadge label={CONFIRMATION_LABEL[p.confirmation_status] ?? p.confirmation_status} tone={CONFIRMATION_TONE[p.confirmation_status] ?? "gray"} />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Jobs by status + recent jobs */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-3">
        <SectionCard title="Jobs by status" subtitle={`${kpis.total_jobs} assigned in total`} className="lg:col-span-1">
          <div className="flex flex-col items-center gap-4">
            <Donut
              segments={
                jobsByStatus.some((r) => r.count > 0)
                  ? jobsByStatus.filter((r) => r.count > 0).map((r) => ({ value: r.count, color: JOB_COLOR[r.status] ?? "#373461" }))
                  : [{ value: 1, color: "#0A1F1C0F" }]
              }
              centerValue={String(kpis.total_jobs)}
              centerLabel="jobs"
            />
            <div className="w-full space-y-2.5">
              {jobsByStatus.map((row) => (
                <div key={row.status} className="flex items-center justify-between text-[12.5px]">
                  <span className="flex items-center gap-2 font-medium text-[#0A1F1C]/70">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: JOB_COLOR[row.status] ?? "#373461" }} />
                    {row.label}
                  </span>
                  <span className="font-semibold text-[#0A1F1C]">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Recent jobs"
          subtitle="Most recently assigned to you"
          className="lg:col-span-2"
          action={
            <Link href={jobsHref} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          {recentJobs.length === 0 ? (
            <div className="text-[12.5px] text-[#0A1F1C]/40">No jobs assigned yet.</div>
          ) : (
            <div className="space-y-1">
              {recentJobs.map((j) => (
                <Link
                  key={j.key}
                  href={j.url}
                  className="flex items-center justify-between gap-2 rounded-xl px-1 py-2.5 hover:bg-[#0A1F1C]/[0.03] md:gap-3 md:px-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{j.client_name ?? j.reference}</div>
                    <div className="truncate text-[11.5px] text-[#0A1F1C]/45">
                      {j.service_name ?? j.type_label} · {j.reference} · {formatDate(j.created_at)}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {j.quoted_amount !== null && (
                      <span className="flex items-center gap-1 text-[11.5px] text-[#0A1F1C]/50">
                        <ReceiptText size={11} />
                        {money(j.quoted_amount)}
                      </span>
                    )}
                    <div className="flex items-center gap-1">
                      {j.action && <StatusBadge label={ACTION_LABEL[j.action]} tone={ACTION_TONE[j.action]} />}
                      <StatusBadge label={JOB_LABEL[j.status] ?? j.status} tone={JOB_TONE[j.status] ?? "gray"} />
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
            { label: "My Jobs", description: "Work assigned to you", href: jobsHref, icon: Briefcase },
            { label: "My Payments", description: "Invoices, balances, receipts", href: paymentsHref, icon: Wallet },
            { label: "My Profile", description: "Details, CV, bank account", href: profileHref, icon: IdCard },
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

VendorDashboard.layout = {
  breadcrumbs: [{ title: "Dashboard", href: "/admin/vendor" }],
};
