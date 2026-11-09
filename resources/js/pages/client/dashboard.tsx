import { formatMoney } from '@/lib/currency';
import { Head, Link, usePage } from "@inertiajs/react";
import React from "react";
import { route } from "ziggy-js";
import { StatusIcon, ViewLabel } from "@/components/client/status-icon";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CircleCheck,
  Clock,
  CreditCard,
  Layers,
  Mail,
  Megaphone,
  MapPin,
  Palette,
  Phone,
  ShoppingBag,
  UserRound,
} from "lucide-react";

// ---------------------------------------------------------------------
// Types — unchanged from the previous dashboard, so
// Client\DashboardController::index() needs no edits.
// ---------------------------------------------------------------------
const MODULES = [
  { label: "Business Registration", icon: Building2, routeName: "portal.business-registration.index" },
  { label: "Virtual Address", icon: MapPin, routeName: "portal.virtual-address.index" },
  { label: "Branding Orders", icon: Palette, routeName: "portal.branding-orders.index" },
  { label: "Digital Marketing", icon: Megaphone, routeName: "portal.digital-marketing.index" },
  { label: "Individual Services", icon: ShoppingBag, routeName: "portal.services.browse" },
];

type OrderStats = {
  total: number;
  active: number;
  pending_payment: number;
  completed: number;
};

type RecentOrder = {
  id: number;
  reference: string;
  status: string;
  amount: number | null;
  paid: boolean;
  created_at: string;
  service?: { name: string } | null;
  engagement?: { reference: string } | null;
};

type AdvisorOrder = {
  key: string;
  title: string;
  status: string;
  status_label: string;
};

type Advisor = {
  id: number;
  name: string;
  title: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  photo_url: string | null;
  is_primary: boolean;
  orders_count: number;
  orders: AdvisorOrder[];
};

// ---------------------------------------------------------------------
// Palette + helpers (same colours as the admin / advisor dashboards)
// ---------------------------------------------------------------------
const CHART_PALETTE = ["#373461", "#1D4ED8", "#0B6E4F", "#C9A227", "#B3401F"];

function tint(hex: string, alpha: number): string {
  const bigint = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${bigint & 255}, ${alpha})`;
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
// Page
// ---------------------------------------------------------------------
export default function Dashboard({
  orderStats = { total: 0, active: 0, pending_payment: 0, completed: 0 },
  recentOrders = [],
  advisors = [],
  advisors_total = 0,
  unassigned_orders_count = 0,
}: {
  orderStats?: OrderStats;
  recentOrders?: RecentOrder[];
  advisors?: Advisor[];
  advisors_total?: number;
  unassigned_orders_count?: number;
}) {
  const { auth } = usePage().props as any;
  const firstName = String(auth?.user?.name ?? "").split(" ")[0];

  // The controller doesn't send a cancelled count, but it's total minus
  // the other two buckets (active = not completed/cancelled).
  const cancelled = Math.max(0, orderStats.total - orderStats.active - orderStats.completed);
  const statusRows = [
    { label: "In progress", count: orderStats.active, color: "#1D4ED8" },
    { label: "Completed", count: orderStats.completed, color: "#0B6E4F" },
    { label: "Cancelled", count: cancelled, color: "#B3401F" },
  ];

  const ordersHref = route("portal.services.index");
  const attentionItems: Array<{ label: string; count: number; href: string; tone?: "red" | "gold" }> = [
    { label: "Orders awaiting payment", count: orderStats.pending_payment, href: ordersHref, tone: "red" },
    { label: "Orders still waiting for an advisor", count: unassigned_orders_count, href: ordersHref, tone: "gold" },
  ];
  const attentionTotal = attentionItems.reduce((sum, item) => sum + item.count, 0);

  return (
    <>
      <Head title="Dashboard" />

      {/* Header */}
      <div className="mb-3 flex flex-col gap-3 md:mb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">
            Welcome back{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Here&apos;s where your orders stand today.
          </p>
          <div className="mt-1 text-[11.5px] text-[#0A1F1C]/40 md:text-[12.5px]">
            {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </div>
        </div>
        <Link
          href={route("portal.services.browse")}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#2C2A50] sm:w-auto"
        >
          Start a new order <ArrowRight size={16} />
        </Link>
      </div>

      {/* KPI row */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <KpiCard icon={Layers} label="Total orders" value={String(orderStats.total)} sublabel="Everything you've placed" accent="#373461" />
        <KpiCard icon={Clock} label="Active orders" value={String(orderStats.active)} sublabel="Currently being worked on" accent="#1D4ED8" />
        <KpiCard icon={CreditCard} label="Awaiting payment" value={String(orderStats.pending_payment)} sublabel="Unpaid and not cancelled" accent="#C9A227" />
        <KpiCard icon={CheckCircle2} label="Completed" value={String(orderStats.completed)} sublabel="Delivered to you" accent="#0B6E4F" />
      </div>

      {/* Attention + orders by status */}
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

        <SectionCard title="Orders by status" subtitle={`${orderStats.total} order${orderStats.total === 1 ? "" : "s"} in total`} className="lg:col-span-2">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
            <Donut
              segments={
                orderStats.total > 0
                  ? statusRows.filter((r) => r.count > 0).map((r) => ({ value: r.count, color: r.color }))
                  : [{ value: 1, color: "#0A1F1C0F" }]
              }
              centerValue={String(orderStats.total)}
              centerLabel="orders"
            />
            <div className="w-full min-w-0 flex-1 space-y-2.5">
              {statusRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between text-[12.5px]">
                  <span className="flex items-center gap-2 font-medium text-[#0A1F1C]/70">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: row.color }} />
                    {row.label}
                  </span>
                  <span className="font-semibold text-[#0A1F1C]">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Recent orders + advisors */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:mb-5 md:gap-4 lg:grid-cols-5">
        <SectionCard
          title="Recent orders"
          subtitle="Your latest five"
          className="lg:col-span-3"
          action={
            <Link href={ordersHref} className="text-[12px] font-semibold text-[#373461] hover:underline">
              View all
            </Link>
          }
        >
          {recentOrders.length === 0 ? (
            <div className="text-[12.5px] text-[#0A1F1C]/40">You haven&apos;t placed any orders yet.</div>
          ) : (
            <div className="space-y-1">
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={route("portal.services.show", order.id)}
                  className="flex flex-col gap-2 rounded-xl px-1 py-2.5 transition hover:bg-[#0A1F1C]/[0.03] min-[480px]:flex-row min-[480px]:items-center min-[480px]:justify-between md:gap-3 md:px-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{order.service?.name ?? order.reference}</div>
                    <div className="truncate text-[11.5px] text-[#0A1F1C]/45">
                      {order.engagement?.reference ?? order.reference} · {formatDate(order.created_at)}
                      {order.amount != null && ` · ${formatMoney(order.amount)}`}
                    </div>
                  </div>
                  <div className="flex flex-none items-center gap-4 min-[480px]:justify-end">
                    <StatusIcon status={order.status} />
                    <span className="text-[#0A1F1C]/60">
                      <ViewLabel />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title={advisors_total > 1 ? "Your advisors" : "Your advisor"}
          subtitle="Who is handling your orders"
          className="lg:col-span-2"
          action={
            advisors_total > 0 ? (
              <Link href={route("portal.advisor.show")} className="text-[12px] font-semibold text-[#373461] hover:underline">
                {advisors_total > advisors.length ? `View all ${advisors_total}` : "View profile"}
              </Link>
            ) : undefined
          }
        >
          {advisors.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl bg-[#FBF3E1] px-3 py-3 text-[12.5px] font-medium text-[#8A6D1D]">
              <AlertTriangle size={15} className="shrink-0" />
              No advisor has been assigned to your account yet.
            </div>
          ) : (
            <div className="space-y-3">
              {advisors.map((advisor) => (
                <div key={advisor.id} className="rounded-xl border border-[#0A1F1C]/8 p-3">
                  <div className="flex items-center gap-3">
                    {advisor.photo_url ? (
                      <img src={advisor.photo_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: tint("#373461", 0.12) }}>
                        <UserRound size={18} style={{ color: "#373461" }} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-[#0A1F1C]">{advisor.name}</span>
                        {advisor.is_primary && (
                          <span className="rounded-full bg-[#EAE9F4] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#373461]">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[11.5px] text-[#0A1F1C]/45">
                        {[advisor.title, advisor.department].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                  </div>

                  {(advisor.email || advisor.phone) && (
                    <div className="mt-2.5 space-y-1 text-[12px] text-[#0A1F1C]/70">
                      {advisor.email && (
                        <div className="flex items-center gap-1.5 break-all">
                          <Mail size={13} className="shrink-0 text-[#373461]" /> {advisor.email}
                        </div>
                      )}
                      {advisor.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone size={13} className="shrink-0 text-[#373461]" /> {advisor.phone}
                        </div>
                      )}
                    </div>
                  )}

                  {advisor.orders_count > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#0A1F1C]/8 pt-2.5">
                      <span className="mr-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">Handling</span>
                      {advisor.orders.map((order) => (
                        <span
                          key={order.key}
                          title={order.status_label}
                          className="rounded-full bg-[#373461]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#373461]"
                        >
                          {order.title}
                        </span>
                      ))}
                      {advisor.orders_count > advisor.orders.length && (
                        <Link href={route("portal.advisor.show")} className="text-[11.5px] font-semibold text-[#373461] hover:underline">
                          +{advisor.orders_count - advisor.orders.length} more
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Browse by category */}
      <SectionCard title="Browse by category" subtitle="Find a service to order">
        <div className="grid grid-cols-2 gap-2.5 md:gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {MODULES.map((mod, i) => {
            const Icon = mod.icon;
            const color = CHART_PALETTE[i % CHART_PALETTE.length];
            return (
              <Link
                key={mod.label}
                href={route(mod.routeName)}
                className="flex flex-col items-start gap-2 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 transition md:gap-3 md:p-4 hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: tint(color, 0.12) }}>
                  <Icon size={17} style={{ color }} />
                </span>
                <span className="text-[12.5px] font-semibold leading-snug text-[#0A1F1C] md:text-[13.5px]">{mod.label}</span>
              </Link>
            );
          })}
        </div>
      </SectionCard>
    </>
  );
}

Dashboard.layout = {
  breadcrumbs: [{ title: "Dashboard", href: "/portal" }],
};