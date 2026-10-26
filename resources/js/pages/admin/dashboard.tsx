import { Deferred, Head, Link, usePage } from "@inertiajs/react";
import { dashboard } from "@/routes/admin";
import { route } from "ziggy-js";
import { Data } from "@/constants/nav-data";
import StatusBadge from "@/components/admin/status-badge";
import {
  TrendingUp,
  TrendingDown,
  Users,
  ClipboardList,
  Wallet,
  Inbox,
  ShieldAlert,
  AlertTriangle,
  ArrowUpRight,
  CircleCheck,
  ClipboardCheck,
  Building2,
  Users2Icon,
} from "lucide-react";

// ---------------------------------------------------------------------
// Types — mirror App\Http\Controllers\Admin\DashboardController::index().
// ---------------------------------------------------------------------
interface Kpis {
  revenue_total: number;
  revenue_this_month: number;
  revenue_growth_pct: number;
  clients_total: number;
  clients_new_this_month: number;
  orders_active: number;
  orders_total: number;
  quote_requests_pending: number;
}

interface RevenuePoint {
  label: string;
  amount: number;
}

interface OrderStatusRow {
  status: string;
  label: string;
  count: number;
}

interface ServiceTypeRevenue {
  name: string;
  amount: number;
  orders: number;
}

interface Attention {
  compliance_overdue: number;
  compliance_due_soon: number;
  vendors_pending_verification: number;
  advisors_pending_verification: number;
  agents_awaiting_setup: number;
  quote_requests_pending: number;
  unpaid_orders: number;
  vendor_payments_disputed: number;
  engagements_at_risk: number;
}

interface RecentOrder {
  reference: string;
  client: string | null;
  service: string | null;
  status: string;
  amount: number;
  paid: boolean;
  created_at: string | null;
}

interface RecentPayment {
  reference: string;
  client: string | null;
  label: string;
  amount: number;
  type: string;
  provider: string;
  paid_at: string | null;
}

interface EngagementHealth {
  total: number;
  open: number;
  on_track: number;
  at_risk: number;
  breached: number;
}

interface VendorHealth {
  total: number;
  verified: number;
  pending: number;
  active: number;
}

interface DashboardProps {
  kpis: Kpis;
  revenueTrend: RevenuePoint[];
  ordersByStatus: OrderStatusRow[];
  revenueByServiceType: ServiceTypeRevenue[];
  attention: Attention;
  recentOrders: RecentOrder[];
  recentPayments: RecentPayment[];
  engagementHealth: EngagementHealth;
  vendorHealth: VendorHealth;
}

// ---------------------------------------------------------------------
// Small formatting helpers — ₦ + toLocaleString matches the convention
// used everywhere else in the admin (clients/packages/engagements Index).
// ---------------------------------------------------------------------
function naira(value: number): string {
  return `₦${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const ORDER_STATUS_TONE: Record<string, "green" | "gold" | "red" | "gray" | "blue"> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: "Pending payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const ORDER_STATUS_BAR_COLOR: Record<string, string> = {
  pending_payment: "#C9A227",
  in_progress: "#1D4ED8",
  completed: "#0B6E4F",
  cancelled: "#B3401F",
};

// Rotating palette for series that don't have a fixed semantic color
// (service types, whatever the top-N happens to be) — every color here
// is already used somewhere else in the admin (badges, stat cards), so
// nothing new is introduced to the design system, just reused more.
const CHART_PALETTE = ["#373461", "#1D4ED8", "#0B6E4F", "#C9A227", "#B3401F", "#8A6D1D"];

function tint(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const bigint = parseInt(clean, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ---------------------------------------------------------------------
// Presentational building blocks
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
  trend,
  accent = "#373461",
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sublabel?: string;
  trend?: { pct: number };
  accent?: string;
}) {
  const trendPositive = (trend?.pct ?? 0) >= 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-5">
      <div className="flex items-center justify-between gap-1">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-xl md:h-9 md:w-9"
          style={{ background: tint(accent, 0.12) }}
        >
          <Icon size={16} style={{ color: accent }} />
        </span>
        {trend && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              trendPositive ? "bg-[#E7F5EF] text-[#0B6E4F]" : "bg-[#FBEEE9] text-[#B3401F]"
            }`}
          >
            {trendPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {Math.abs(trend.pct)}%
          </span>
        )}
      </div>
      <div className="mt-2 truncate text-lg font-semibold text-[#0A1F1C] md:mt-3 md:text-[22px]">{value}</div>
      <div className="mt-0.5 text-[11px] leading-snug text-[#0A1F1C]/45 md:text-[12px]">{label}</div>
      {sublabel && <div className="mt-1.5 line-clamp-2 text-[10.5px] leading-snug text-[#0A1F1C]/35 md:mt-2 md:text-[11px]">{sublabel}</div>}
      <div className="-mx-3 -mb-3 mt-3 h-1 md:-mx-5 md:-mb-5 md:mt-4" style={{ background: `linear-gradient(90deg, ${accent}, ${tint(accent, 0.15)})` }} />
    </div>
  );
}

/**
 * SVG area + line chart, gradient-filled — no charting library in this
 * repo (no package.json in the uploaded zip), so this is hand-rolled
 * plain SVG, same "no new dependency" approach as the rest of the admin's
 * icons. viewBox is a fixed aspect ratio and stretched via
 * preserveAspectRatio="none" so it always fills the card's width.
 */
function RevenueTrendChart({ points }: { points: RevenuePoint[] }) {
  const width = 560;
  const height = 168;
  const padX = 10;
  const padY = 14;
  const max = Math.max(1, ...points.map((p) => p.amount));
  const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((p, i) => ({
    ...p,
    x: padX + i * stepX,
    y: height - padY - (p.amount / max) * (height - padY * 2),
  }));

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`
      : "";

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-40 w-full">
        <defs>
          <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#373461" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#373461" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="revenueLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#C9A227" />
          </linearGradient>
        </defs>
        {coords.length > 0 && (
          <>
            <path d={areaPath} fill="url(#revenueFill)" stroke="none" />
            <path d={linePath} fill="none" stroke="url(#revenueLine)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            {coords.map((c) => (
              <circle key={c.label} cx={c.x} cy={c.y} r={3.5} fill="#fff" stroke="#373461" strokeWidth={2}>
                <title>{`${c.label}: ${naira(c.amount)}`}</title>
              </circle>
            ))}
          </>
        )}
      </svg>
      <div className="mt-1 flex px-1">
        {points.map((p) => (
          <span key={p.label} className="flex-1 text-center text-[10px] font-medium text-[#0A1F1C]/45 md:text-[11px]">
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Generic SVG donut — stacked ring segments via strokeDasharray, rotated -90° so the first segment starts at 12 o'clock. */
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
  const total = Math.max(
    1,
    segments.reduce((sum, s) => sum + s.value, 0)
  );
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

function OrdersByStatusChart({ rows }: { rows: OrderStatusRow[] }) {
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const segments = rows
    .filter((r) => r.count > 0)
    .map((r) => ({ value: r.count, color: ORDER_STATUS_BAR_COLOR[r.status] ?? "#373461" }));

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
      <Donut
        segments={segments.length > 0 ? segments : [{ value: 1, color: "#0A1F1C0F" }]}
        centerValue={String(total)}
        centerLabel="orders"
      />
      <div className="w-full min-w-0 flex-1 space-y-2.5">
        {rows.map((row) => (
          <div key={row.status} className="flex items-center justify-between text-[12.5px]">
            <span className="flex items-center gap-2 font-medium text-[#0A1F1C]/70">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: ORDER_STATUS_BAR_COLOR[row.status] ?? "#373461" }} />
              {row.label}
            </span>
            <span className="font-semibold text-[#0A1F1C]">{row.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ServiceTypeRevenueList({ rows }: { rows: ServiceTypeRevenue[] }) {
  if (rows.length === 0) {
    return <div className="text-[12.5px] text-[#0A1F1C]/40">No paid orders yet.</div>;
  }

  const max = Math.max(1, ...rows.map((r) => r.amount));

  return (
    <div className="space-y-3.5">
      {rows.map((row, i) => {
        const color = CHART_PALETTE[i % CHART_PALETTE.length];
        return (
          <div key={row.name}>
            <div className="mb-1 flex items-center justify-between text-[12.5px]">
              <span className="flex items-center gap-2 font-medium text-[#0A1F1C]/70">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                {row.name}
              </span>
              <span className="font-semibold text-[#0A1F1C]">{naira(row.amount)}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0A1F1C]/6">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${Math.max(3, Math.round((row.amount / max) * 100))}%`, background: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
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

  const palette =
    tone === "red"
      ? { bg: "#FBEEE9", color: "#B3401F" }
      : { bg: "#FBF3E1", color: "#8A6D1D" };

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
// Loading skeletons — shown in place of the sections above while their
// Inertia::defer() group is still in flight (see the <Deferred> wrappers
// below). Sized to roughly match the content they stand in for, so
// nothing jumps around once real data swaps in.
// ---------------------------------------------------------------------
function ChartSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="flex h-40 items-end gap-2">
        {[38, 62, 48, 80, 58, 92].map((h, i) => (
          <div key={i} className="flex-1 rounded-t-md bg-[#0A1F1C]/6" style={{ height: `${h}%` }} />
        ))}
      </div>
      <div className="mt-2 flex gap-2 px-1">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-2.5 flex-1 rounded bg-[#0A1F1C]/6" />
        ))}
      </div>
    </div>
  );
}

function BarListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="h-2.5 w-24 rounded bg-[#0A1F1C]/6" />
            <div className="h-2.5 w-12 rounded bg-[#0A1F1C]/6" />
          </div>
          <div className="h-2 w-full rounded-full bg-[#0A1F1C]/6" />
        </div>
      ))}
    </div>
  );
}

function ActivityListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-1">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-3 w-2/3 rounded bg-[#0A1F1C]/6" />
            <div className="h-2.5 w-1/2 rounded bg-[#0A1F1C]/6" />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <div className="h-3 w-14 rounded bg-[#0A1F1C]/6" />
            <div className="h-4 w-16 rounded-full bg-[#0A1F1C]/6" />
          </div>
        </div>
      ))}
    </div>
  );
}

function HealthCardSkeleton() {
  return (
    <div className="flex animate-pulse items-center gap-5">
      <div className="h-[84px] w-[84px] shrink-0 rounded-full bg-[#0A1F1C]/6" />
      <div className="grid flex-1 grid-cols-2 gap-2.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 rounded-xl bg-[#0A1F1C]/6" />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------
// Every field defaults to zero/empty so the page can never throw — not
// just belt-and-braces: Inertia SSR renders this component against
// whatever props the server actually sent, and if the `admin.dashboard`
// route on the server isn't wired to DashboardController@index (e.g. an
// old build, or a partial merge that only picked up this file), every
// prop below arrives as undefined. Better to render a dashboard full of
// zeros than crash the whole admin app.
const DEFAULT_KPIS: Kpis = {
  revenue_total: 0,
  revenue_this_month: 0,
  revenue_growth_pct: 0,
  clients_total: 0,
  clients_new_this_month: 0,
  orders_active: 0,
  orders_total: 0,
  quote_requests_pending: 0,
};

const DEFAULT_ATTENTION: Attention = {
  compliance_overdue: 0,
  compliance_due_soon: 0,
  vendors_pending_verification: 0,
  advisors_pending_verification: 0,
  agents_awaiting_setup: 0,
  quote_requests_pending: 0,
  unpaid_orders: 0,
  vendor_payments_disputed: 0,
  engagements_at_risk: 0,
};

const DEFAULT_ENGAGEMENT_HEALTH: EngagementHealth = {
  total: 0,
  open: 0,
  on_track: 0,
  at_risk: 0,
  breached: 0,
};

const DEFAULT_VENDOR_HEALTH: VendorHealth = {
  total: 0,
  verified: 0,
  pending: 0,
  active: 0,
};

export default function Dashboard(props: Partial<DashboardProps>) {
  const { auth } = usePage().props as any;
  const firstName = (auth?.user?.name || "").split(" ")[0];

  const kpis: Kpis = { ...DEFAULT_KPIS, ...props.kpis };
  const attention: Attention = { ...DEFAULT_ATTENTION, ...props.attention };
  const engagementHealth: EngagementHealth = { ...DEFAULT_ENGAGEMENT_HEALTH, ...props.engagementHealth };
  const vendorHealth: VendorHealth = { ...DEFAULT_VENDOR_HEALTH, ...props.vendorHealth };
  const revenueTrend = props.revenueTrend ?? [];
  const ordersByStatus = props.ordersByStatus ?? [];
  const revenueByServiceType = props.revenueByServiceType ?? [];
  const recentOrders = props.recentOrders ?? [];
  const recentPayments = props.recentPayments ?? [];

  const attentionItems: Array<{ label: string; count: number; href: string; tone?: "red" | "gold" }> = [
    { label: "Compliance obligations overdue", count: attention.compliance_overdue, href: route("admin.compliance-obligations.index"), tone: "red" },
    { label: "Compliance due soon", count: attention.compliance_due_soon, href: route("admin.compliance-obligations.index"), tone: "gold" },
    { label: "Vendors awaiting verification", count: attention.vendors_pending_verification, href: route("admin.vendors.index"), tone: "gold" },
    { label: "Advisor accounts awaiting setup", count: attention.agents_awaiting_setup, href: route("admin.advisors.index"), tone: "gold" },
    { label: "Advisors awaiting verification", count: attention.advisors_pending_verification, href: route("admin.advisors.index"), tone: "gold" },
    { label: "Quote requests pending", count: attention.quote_requests_pending, href: route("admin.quote-requests.index"), tone: "gold" },
    { label: "Unpaid service orders", count: attention.unpaid_orders, href: route("admin.service-orders.index"), tone: "red" },
    { label: "Vendor payments disputed", count: attention.vendor_payments_disputed, href: route("admin.vendors.index"), tone: "red" },
    { label: "Engagements at risk / breached", count: attention.engagements_at_risk, href: route("admin.engagements.index"), tone: "red" },
  ];
  const attentionTotal = attentionItems.reduce((sum, item) => sum + item.count, 0);

  return (
    <>
      <Head title="Dashboard" />

      <div className="mb-3 flex flex-col gap-0.5 md:mb-6 md:gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">
            Welcome back{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Here&apos;s what&apos;s happening across the business today.
          </p>
        </div>
        <div className="text-[11.5px] text-[#0A1F1C]/40 md:text-[12.5px]">
          {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </div>
      </div>

      {/* KPI row */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <KpiCard
          icon={Wallet}
          label="Revenue this month"
          value={naira(kpis.revenue_this_month)}
          sublabel={`${naira(kpis.revenue_total)} all-time`}
          trend={{ pct: kpis.revenue_growth_pct }}
          accent="#373461"
        />
        <KpiCard
          icon={ClipboardList}
          label="Active service orders"
          value={String(kpis.orders_active)}
          sublabel={`${kpis.orders_total} total orders`}
          accent="#1D4ED8"
        />
        <KpiCard
          icon={Users}
          label="Clients"
          value={String(kpis.clients_total)}
          sublabel={`+${kpis.clients_new_this_month} new this month`}
          accent="#0B6E4F"
        />
        <KpiCard
          icon={Inbox}
          label="Quote requests pending"
          value={String(kpis.quote_requests_pending)}
          sublabel="From the services marketplace"
          accent="#C9A227"
        />
      </div>

      {/* Attention + charts row */}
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

        <SectionCard title="Revenue, last 6 months" subtitle="Confirmed payments only" className="lg:col-span-2">
          <Deferred data="revenueTrend" fallback={<ChartSkeleton />}>
            <RevenueTrendChart points={revenueTrend} />
          </Deferred>
        </SectionCard>
      </div>

      {/* Orders + revenue breakdown */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-2">
        <SectionCard title="Orders by status" subtitle={`${kpis.orders_total} service orders total`}>
          <Deferred data="ordersByStatus" fallback={<BarListSkeleton rows={4} />}>
            <OrdersByStatusChart rows={ordersByStatus} />
          </Deferred>
        </SectionCard>

        <SectionCard title="Revenue by service type" subtitle="Top categories, paid orders">
          <Deferred data="revenueByServiceType" fallback={<BarListSkeleton rows={5} />}>
            <ServiceTypeRevenueList rows={revenueByServiceType} />
          </Deferred>
        </SectionCard>
      </div>

      {/* Engagement + vendor health */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-2">
        <SectionCard
          title="Engagements"
          subtitle="Business registration cases"
          action={
            <Link href={route("admin.engagements.index")} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          <Deferred data="engagementHealth" fallback={<HealthCardSkeleton />}>
            <div className="flex flex-col items-center gap-3 min-[420px]:flex-row min-[420px]:gap-5">
              <Donut
                segments={
                  engagementHealth.total > 0
                    ? [
                        { value: engagementHealth.on_track, color: "#0B6E4F" },
                        { value: engagementHealth.at_risk, color: "#C9A227" },
                        { value: engagementHealth.breached, color: "#B3401F" },
                      ].filter((s) => s.value > 0)
                    : [{ value: 1, color: "#0A1F1C0F" }]
                }
                size={84}
                thickness={11}
                centerValue={String(engagementHealth.total)}
              />
              <div className="grid w-full flex-1 grid-cols-2 gap-2 md:gap-2.5">
                {[
                  { label: "Open", value: engagementHealth.open, icon: ClipboardCheck, color: "#1D4ED8" },
                  { label: "On track", value: engagementHealth.on_track, icon: Building2, color: "#0B6E4F" },
                  { label: "At risk", value: engagementHealth.at_risk, icon: AlertTriangle, color: "#C9A227" },
                  { label: "Breached", value: engagementHealth.breached, icon: ShieldAlert, color: "#B3401F" },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl px-2.5 py-2.5" style={{ background: tint(stat.color, 0.08) }}>
                    <stat.icon size={13} style={{ color: stat.color }} />
                    <div className="mt-1.5 text-[15px] font-semibold text-[#0A1F1C]">{stat.value}</div>
                    <div className="text-[10.5px] text-[#0A1F1C]/50">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </Deferred>
        </SectionCard>

        <SectionCard
          title="Vendors"
          subtitle="Network status"
          action={
            <Link href={route("admin.vendors.index")} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          <Deferred data="vendorHealth" fallback={<HealthCardSkeleton />}>
            <div className="flex flex-col items-center gap-3 min-[420px]:flex-row min-[420px]:gap-5">
              <Donut
                segments={
                  vendorHealth.total > 0
                    ? [
                        { value: vendorHealth.verified, color: "#0B6E4F" },
                        { value: vendorHealth.pending, color: "#C9A227" },
                        { value: Math.max(0, vendorHealth.total - vendorHealth.verified - vendorHealth.pending), color: "#B3401F" },
                      ].filter((s) => s.value > 0)
                    : [{ value: 1, color: "#0A1F1C0F" }]
                }
                size={84}
                thickness={11}
                centerValue={String(vendorHealth.total)}
              />
              <div className="grid w-full flex-1 grid-cols-2 gap-2 md:gap-2.5">
                {[
                  { label: "Verified", value: vendorHealth.verified, icon: CircleCheck, color: "#0B6E4F" },
                  { label: "Pending", value: vendorHealth.pending, icon: AlertTriangle, color: "#C9A227" },
                  { label: "Active", value: vendorHealth.active, icon: TrendingUp, color: "#1D4ED8" },
                  { label: "Total", value: vendorHealth.total, icon: Users2Icon, color: "#373461" },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl px-2.5 py-2.5" style={{ background: tint(stat.color, 0.08) }}>
                    <stat.icon size={13} style={{ color: stat.color }} />
                    <div className="mt-1.5 text-[15px] font-semibold text-[#0A1F1C]">{stat.value}</div>
                    <div className="text-[10.5px] text-[#0A1F1C]/50">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </Deferred>
        </SectionCard>
      </div>

      {/* Recent activity */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-2">
        <SectionCard
          title="Recent orders"
          action={
            <Link href={route("admin.service-orders.index")} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          <Deferred data="recentOrders" fallback={<ActivityListSkeleton rows={5} />}>
            {recentOrders.length === 0 ? (
              <div className="text-[12.5px] text-[#0A1F1C]/40">No orders yet.</div>
            ) : (
              <div className="space-y-1">
                {recentOrders.map((order) => (
                  <div key={order.reference} className="flex items-center justify-between gap-2 rounded-xl px-1 py-2.5 hover:bg-[#0A1F1C]/[0.03] md:gap-3 md:px-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{order.service ?? order.reference}</div>
                      <div className="truncate text-[11.5px] text-[#0A1F1C]/45">
                        {order.client ?? "—"} · {order.reference} · {formatDate(order.created_at)}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[12.5px] font-semibold text-[#0A1F1C] md:text-[13px]">{naira(order.amount)}</span>
                      <StatusBadge label={ORDER_STATUS_LABEL[order.status] ?? order.status} tone={ORDER_STATUS_TONE[order.status] ?? "gray"} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Deferred>
        </SectionCard>

        <SectionCard
          title="Recent payments"
          action={
            <Link href={route("admin.payments.index")} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          <Deferred data="recentPayments" fallback={<ActivityListSkeleton rows={5} />}>
            {recentPayments.length === 0 ? (
              <div className="text-[12.5px] text-[#0A1F1C]/40">No confirmed payments yet.</div>
            ) : (
              <div className="space-y-1">
                {recentPayments.map((payment) => (
                  <div key={payment.reference} className="flex items-center justify-between gap-2 rounded-xl px-1 py-2.5 hover:bg-[#0A1F1C]/[0.03] md:gap-3 md:px-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{payment.client ?? "—"}</div>
                      <div className="truncate text-[11.5px] text-[#0A1F1C]/45">
                        {payment.label} · {formatDate(payment.paid_at)}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[12.5px] font-semibold text-[#0A1F1C] md:text-[13px]">{naira(payment.amount)}</span>
                      <span className="text-[10.5px] uppercase tracking-wide text-[#0A1F1C]/35">{payment.provider.replace("_", " ")}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Deferred>
        </SectionCard>
      </div>

      {/* Quick links */}
      <SectionCard title="Quick links" subtitle="Jump into a module">
        <div className="grid grid-cols-2 gap-2.5 md:gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Data.SAMPLE_CARDS.map((card, i) => {
            const Icon = card.icon;
            const color = CHART_PALETTE[i % CHART_PALETTE.length];
            return (
              <Link
                key={card.route}
                href={route(card.route)}
                className="flex flex-col items-start gap-2 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 transition md:gap-3 md:p-4 hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: tint(color, 0.12) }}>
                  <Icon size={17} style={{ color }} />
                </span>
                <span className="text-[12.5px] font-semibold leading-snug text-[#0A1F1C] md:text-[13.5px]">{card.label}</span>
              </Link>
            );
          })}
        </div>
      </SectionCard>
    </>
  );
}

Dashboard.layout = {
  breadcrumbs: [
    {
      title: "Dashboard",
      href: dashboard(),
    },
  ],
};
