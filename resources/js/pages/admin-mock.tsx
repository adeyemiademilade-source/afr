import React, { useState, useEffect } from "react";
import {
  LayoutDashboard, FileText, Users, FolderOpen, CreditCard,
  Calendar, UserCog, Settings, Bell, Search, LogOut, Menu,
  AlertTriangle, CheckCircle2, Clock, TrendingUp, TrendingDown,
  AlertCircle, RefreshCw, Plus, Download, ChevronRight,
  ArrowUpRight, Activity, Inbox, Send, UserPlus, MoreHorizontal,
  Zap, Shield, Building2, Receipt, MapPin, Mail, Phone,
  ChevronDown, XCircle, Circle, BarChart2, Target, Layers,
} from "lucide-react";

import Logo from '../../assets/img/logo.jpg';

/**
 * Formation Admin — Dashboard Overview (Standalone Module)
 *
 * Sections:
 *   1. Alert bar — actionable warnings
 *   2. KPI stat cards (6) with trend indicators
 *   3. Revenue sparkline chart (SVG)
 *   4. Engagement pipeline summary (status breakdown)
 *   5. Recent engagements table
 *   6. Advisor workload bar chart
 *   7. Alerts sidebar (SLA + doc queue)
 *   8. Activity feed
 *   9. Quick actions panel
 *  10. Compliance snapshot
 */

/* ══════════════════════════════════════════════════════════
   DESIGN TOKENS
══════════════════════════════════════════════════════════ */
const C = {
  sidebarBg: "#1b1935",
  green:     "#0B6E4F",
  gold:      "#D4A954",
  navy:      "#1A3A5C",
  red:       "#B3401F",
  purple:    "#7B2D8B",
  amber:     "#C07A16",
  teal:      "#2D6A4F",
  muted:     "rgba(10,31,28,0.50)",
  border:    "rgba(10,31,28,0.09)",
};

/* ══════════════════════════════════════════════════════════
   MOCK DATA
══════════════════════════════════════════════════════════ */
const KPI_CARDS = [
  { label: "Active Engagements",   value: "24",    sub: "Across 5 advisors",     icon: FileText,    color: C.green,  trend: +12, trendLabel: "vs last month"    },
  { label: "Revenue This Month",   value: "₦2.4M", sub: "vs ₦1.9M last month",  icon: CreditCard,  color: C.navy,   trend: +26, trendLabel: "month-on-month"   },
  { label: "New Clients",          value: "18",    sub: "This month",            icon: Users,       color: C.purple, trend: +8,  trendLabel: "vs last month"    },
  { label: "Pending Documents",    value: "7",     sub: "Awaiting verification", icon: FolderOpen,  color: C.amber,  trend: -3,  trendLabel: "from last week"   },
  { label: "SLA Compliance",       value: "96%",   sub: "1 breach this month",   icon: Shield,      color: C.teal,   trend: +2,  trendLabel: "improvement"      },
  { label: "Avg. Completion Time", value: "5.2d",  sub: "Private Ltd (7d SLA)",  icon: Clock,       color: C.navy,   trend: -8,  trendLabel: "faster"           },
];

const REVENUE_DATA = [
  { month: "Jan", value: 980  },
  { month: "Feb", value: 1120 },
  { month: "Mar", value: 1340 },
  { month: "Apr", value: 1180 },
  { month: "May", value: 1650 },
  { month: "Jun", value: 2400 },
];

const PIPELINE_STATUSES = [
  { label: "Pending Payment",    count: 3,  color: C.amber,  status: "pending_payment"     },
  { label: "Docs Requested",     count: 5,  color: C.navy,   status: "documents_requested"  },
  { label: "Docs Received",      count: 4,  color: C.navy,   status: "documents_received"   },
  { label: "CAC Submitted",      count: 6,  color: C.purple, status: "cac_submitted"        },
  { label: "CAC Processing",     count: 4,  color: C.purple, status: "cac_processing"       },
  { label: "CAC Approved",       count: 2,  color: C.green,  status: "cac_approved"         },
];

const RECENT_ENGAGEMENTS = [
  { id: "ENG-001", client: "Adaeze Okonkwo",   initials: "AO", type: "Private Ltd",  status: "cac_processing",     sla: "on_track", advisor: "Chidinma N.", amount: "₦65,000", date: "12 Jun", docs: "4/4" },
  { id: "ENG-002", client: "Babatunde Lawal",  initials: "BL", type: "Business Name",status: "documents_requested", sla: "at_risk",  advisor: "Tochukwu E.", amount: "₦15,000", date: "10 Jun", docs: "0/2" },
  { id: "ENG-003", client: "Fatima Aliyu",     initials: "FA", type: "NGO/Trustee",  status: "payment_received",   sla: "on_track", advisor: "Chidinma N.", amount: "₦90,000", date: "9 Jun",  docs: "0/6" },
  { id: "ENG-004", client: "Emeka Igwe",       initials: "EI", type: "Private Ltd",  status: "cac_approved",       sla: "on_track", advisor: "Aisha M.",    amount: "₦65,000", date: "5 Jun",  docs: "4/4" },
  { id: "ENG-005", client: "Ngozi Kalu",       initials: "NK", type: "Trademark",    status: "cac_submitted",      sla: "breached", advisor: "Tochukwu E.", amount: "₦55,000", date: "1 Jun",  docs: "3/3" },
  { id: "ENG-006", client: "Olumide Adeyemi",  initials: "OA", type: "LLP",          status: "documents_received", sla: "on_track", advisor: "Aisha M.",    amount: "₦85,000", date: "8 Jun",  docs: "5/5" },
];

const ADVISORS = [
  { name: "Chidinma Nwosu",  initials: "CN", dept: "Corporate Services", cases: 12, max: 20, location: "Lagos"  },
  { name: "Tochukwu Eze",   initials: "TE", dept: "Corporate Services", cases: 9,  max: 20, location: "Lagos"  },
  { name: "Aisha Musa",     initials: "AM", dept: "Corporate Services", cases: 14, max: 15, location: "Abuja"  },
  { name: "Fatima Aliyu",   initials: "FA", dept: "Advisory",           cases: 5,  max: 12, location: "Abuja"  },
  { name: "Ngozi Kalu",     initials: "NK", dept: "Operations",         cases: 3,  max: 20, location: "Lagos"  },
];

const SLA_ALERTS = [
  { id: "ENG-002", client: "Babatunde Lawal", type: "Business Name", sla: "at_risk",  hours: "4h remaining"  },
  { id: "ENG-005", client: "Ngozi Kalu",      type: "Trademark",     sla: "breached", hours: "2d overdue"    },
];

const DOC_QUEUE = [
  { client: "Babatunde Lawal", docType: "National ID",  engagement: "ENG-002", wait: "2h" },
  { client: "Fatima Aliyu",    docType: "Utility Bill", engagement: "ENG-003", wait: "4h" },
  { client: "Fatima Aliyu",    docType: "National ID",  engagement: "ENG-003", wait: "4h" },
];

const ACTIVITY = [
  { time: "14:32", actor: "Chidinma N.", action: "Updated",    target: "ENG-001",          detail: "status → CAC Processing",  color: C.purple },
  { time: "13:15", actor: "System",      action: "Payment",    target: "ENG-003",          detail: "₦90,000 received via Paystack", color: C.green },
  { time: "12:04", actor: "Aisha M.",    action: "Verified",   target: "ENG-006 docs",     detail: "5 documents approved",     color: C.navy  },
  { time: "11:47", actor: "Tochukwu E.",action: "Requested",  target: "ENG-002",          detail: "documents from client",    color: C.amber },
  { time: "10:30", actor: "System",      action: "SLA alert",  target: "ENG-005",          detail: "Trademark 2d overdue",     color: C.red   },
  { time: "09:15", actor: "Chidinma N.", action: "Submitted",  target: "ENG-001 to CAC",   detail: "Reference: CAC/PL/2025", color: C.teal  },
  { time: "08:45", actor: "System",      action: "Reminder",   target: "Babatunde Lawal",  detail: "Doc upload reminder sent", color: C.navy  },
];

const COMPLIANCE_SNAPSHOT = [
  { client: "Emeka Igwe",      type: "Annual Returns",   due: "15 Jul", daysLeft: 32, status: "upcoming" },
  { client: "Ngozi Kalu",      type: "VAT Return",       due: "21 Jun", daysLeft: 8,  status: "due_soon" },
  { client: "Adaeze Okonkwo",  type: "PAYE Remittance",  due: "10 Jun", daysLeft: -3, status: "overdue"  },
];

/* ══════════════════════════════════════════════════════════
   STATUS HELPERS
══════════════════════════════════════════════════════════ */
const STATUS_META = {
  pending_payment:     { label: "Pending Payment",  bg: "#FFF4E0", color: C.amber  },
  payment_received:    { label: "Payment Received", bg: "#E8F5F0", color: C.green  },
  documents_requested: { label: "Docs Requested",   bg: "#EEF3FA", color: C.navy   },
  documents_received:  { label: "Docs Received",    bg: "#EEF3FA", color: C.navy   },
  cac_submitted:       { label: "CAC Submitted",    bg: "#F3ECF9", color: C.purple },
  cac_processing:      { label: "CAC Processing",   bg: "#F3ECF9", color: C.purple },
  cac_approved:        { label: "CAC Approved",     bg: "#E8F5F0", color: C.green  },
  cac_rejected:        { label: "CAC Rejected",     bg: "#FBEEE9", color: C.red    },
  completed:           { label: "Completed",        bg: "#E8F5F0", color: C.green  },
};
const SLA_META = {
  on_track: { label: "On Track", color: C.green  },
  at_risk:  { label: "At Risk",  color: C.amber  },
  breached: { label: "Breached", color: C.red    },
};

function StatusBadge({ status }) {
  const m = STATUS_META[status] ?? { label: status, bg: "#F0F2F1", color: C.muted };
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
      style={{ background: m.bg, color: m.color }}>{m.label}</span>
  );
}

function SLADot({ sla }) {
  const m = SLA_META[sla] ?? SLA_META.on_track;
  return (
    <span className="flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap" style={{ color: m.color }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  );
}

/* ══════════════════════════════════════════════════════════
   REVENUE SPARKLINE (SVG)
══════════════════════════════════════════════════════════ */
function RevenueSpark() {
  const W = 320, H = 80, PAD = 12;
  const vals = REVENUE_DATA.map(d => d.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const scaleY = v => H - PAD - ((v - min) / (max - min)) * (H - PAD * 2);
  const scaleX = i => PAD + (i / (vals.length - 1)) * (W - PAD * 2);

  const pts = vals.map((v, i) => `${scaleX(i)},${scaleY(v)}`).join(" ");
  const areaPath = `M${scaleX(0)},${scaleY(vals[0])} ${vals.map((v, i) => `L${scaleX(i)},${scaleY(v)}`).join(" ")} L${scaleX(vals.length - 1)},${H} L${scaleX(0)},${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 80 }}>
      <defs>
        <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.green} stopOpacity="0.2" />
          <stop offset="100%" stopColor={C.green} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#spark-grad)" />
      <polyline points={pts} fill="none" stroke={C.green} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => (
        <circle key={i} cx={scaleX(i)} cy={scaleY(v)} r={i === vals.length - 1 ? 4 : 2.5}
          fill={i === vals.length - 1 ? C.green : "white"}
          stroke={C.green} strokeWidth={i === vals.length - 1 ? 2 : 1.5} />
      ))}
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════
   PIPELINE BAR
══════════════════════════════════════════════════════════ */
function PipelineBar() {
  const total = PIPELINE_STATUSES.reduce((a, s) => a + s.count, 0);
  return (
    <div>
      {/* Stacked bar */}
      <div className="flex h-3 overflow-hidden rounded-full mb-3">
        {PIPELINE_STATUSES.map((s, i) => (
          <div key={s.status}
            className="h-full transition-all"
            style={{ width: `${(s.count / total) * 100}%`, background: s.color, opacity: 0.85 + i * 0.02 }}
            title={`${s.label}: ${s.count}`}
          />
        ))}
      </div>
      {/* Legend */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
        {PIPELINE_STATUSES.map(s => (
          <div key={s.status} className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] text-[#0A1F1C]/60">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="text-[11px] font-bold text-[#0A1F1C]">{s.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   NAV SIDEBAR (shared layout shell)
══════════════════════════════════════════════════════════ */
const NAV_ITEMS = [
  { id: "dashboard",   label: "Dashboard",   icon: LayoutDashboard, badge: null  },
  { id: "engagements", label: "Engagements", icon: FileText,        badge: 24    },
  { id: "clients",     label: "Clients",     icon: Users,           badge: null  },
  { id: "documents",   label: "Documents",   icon: FolderOpen,      badge: 7, badgeColor: C.amber },
  { id: "payments",    label: "Payments",    icon: CreditCard,      badge: null  },
  { id: "compliance",  label: "Compliance",  icon: Calendar,        badge: 1, badgeColor: C.red   },
  { id: "advisors",    label: "Advisors",    icon: UserCog,         badge: null  },
  { id: "settings",    label: "Settings",    icon: Settings,        badge: null  },
];

/* ══════════════════════════════════════════════════════════
   DASHBOARD OVERVIEW COMPONENT
══════════════════════════════════════════════════════════ */
function DashboardOverview() {
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("Just now");

  function handleRefresh() {
    setRefreshing(true);
    setTimeout(() => { setRefreshing(false); setLastUpdated("Just now"); }, 900);
  }

  return (
    <div className="space-y-5">

      {/* ── 1. ALERT BAR ── */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-start gap-3 rounded-2xl border border-[#B3401F]/20 bg-[#FBEEE9] px-4 py-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#B3401F]" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-[#B3401F]">3 items require immediate attention</p>
            <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-[#B3401F]/70">
              <span>• ENG-005 SLA breached (2d overdue)</span>
              <span>• 7 documents awaiting verification</span>
              <span>• Adaeze Okonkwo PAYE overdue (3d)</span>
            </div>
          </div>
          <button className="shrink-0 rounded-lg border border-[#B3401F]/25 px-3 py-1.5 text-[11px] font-semibold text-[#B3401F] hover:bg-[#B3401F]/8 transition-colors whitespace-nowrap">
            View all
          </button>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button onClick={handleRefresh}
            className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/10 bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#0A1F1C]/60 shadow-sm hover:border-[#0B6E4F]/25 hover:text-[#0B6E4F] transition-colors">
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
          <span className="text-[11px] text-[#0A1F1C]/35 whitespace-nowrap">Updated {lastUpdated}</span>
        </div>
      </div>

      {/* ── 2. KPI CARDS ── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {KPI_CARDS.map((card) => {
          const Icon = card.icon;
          const up = card.trend > 0;
          const neutral = card.trend === 0;
          return (
            <div key={card.label} className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ background: card.color + "12" }}>
                  <Icon size={17} style={{ color: card.color }} />
                </span>
                {!neutral && (
                  <span className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${up ? "bg-[#E8F5F0] text-[#0B6E4F]" : "bg-[#FBEEE9] text-[#B3401F]"}`}>
                    {up ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                    {Math.abs(card.trend)}%
                  </span>
                )}
              </div>
              <p className="font-serif text-[22px] font-bold text-[#0A1F1C] leading-none">{card.value}</p>
              <p className="mt-1 text-[12px] font-semibold text-[#0A1F1C]">{card.label}</p>
              <p className="mt-0.5 text-[10px] text-[#0A1F1C]/35">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* ── 3+4. REVENUE CHART + PIPELINE ── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Revenue chart */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-semibold text-[#0A1F1C]">Revenue Trend</h3>
              <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Monthly (₦ thousands) · Jan–Jun 2025</p>
            </div>
            <div className="text-right">
              <p className="font-serif text-lg font-bold text-[#0B6E4F]">₦2.4M</p>
              <p className="text-[10px] text-[#0B6E4F]/70 flex items-center gap-0.5 justify-end">
                <TrendingUp size={10} /> +26% MoM
              </p>
            </div>
          </div>
          <RevenueSpark />
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#0A1F1C]/35">
            {REVENUE_DATA.map(d => <span key={d.month}>{d.month}</span>)}
          </div>
        </div>

        {/* Pipeline breakdown */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-semibold text-[#0A1F1C]">Engagement Pipeline</h3>
              <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Active engagements by stage</p>
            </div>
            <div className="text-right">
              <p className="font-serif text-lg font-bold text-[#0A1F1C]">
                {PIPELINE_STATUSES.reduce((a, s) => a + s.count, 0)}
              </p>
              <p className="text-[10px] text-[#0A1F1C]/35">total active</p>
            </div>
          </div>
          <PipelineBar />
        </div>
      </div>

      {/* ── 5. RECENT ENGAGEMENTS + SIDEBAR ── */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Recent engagements table */}
        <div className="xl:col-span-2 rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
            <div>
              <h3 className="font-semibold text-[#0A1F1C]">Recent Engagements</h3>
              <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Last 7 days · sorted by updated</p>
            </div>
            <div className="flex items-center gap-2">
              <button className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/10 px-3 py-1.5 text-[11px] font-semibold text-[#0A1F1C]/55 hover:border-[#0B6E4F]/25 hover:text-[#0B6E4F] transition-colors">
                <Plus size={11} /> New
              </button>
              <button className="text-[12px] font-semibold text-[#0B6E4F] hover:underline transition-colors whitespace-nowrap">
                View all →
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-[#0A1F1C]/6 bg-[#F7F9F8]">
                  {["Client","Type","Status","SLA","Advisor","Amount","Docs"].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-[#0A1F1C]/35">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0A1F1C]/4">
                {RECENT_ENGAGEMENTS.map(eng => (
                  <tr key={eng.id} className="group hover:bg-[#F7F9F8] transition-colors cursor-pointer">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold text-[#0B6E4F]"
                          style={{ background: C.green + "15" }}>
                          {eng.initials}
                        </div>
                        <div>
                          <p className="font-semibold text-[#0A1F1C] whitespace-nowrap">{eng.client}</p>
                          <p className="text-[10px] text-[#0A1F1C]/35">{eng.id} · {eng.date}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#0A1F1C]/60 whitespace-nowrap">{eng.type}</td>
                    <td className="px-4 py-3"><StatusBadge status={eng.status} /></td>
                    <td className="px-4 py-3"><SLADot sla={eng.sla} /></td>
                    <td className="px-4 py-3 text-[#0A1F1C]/55 whitespace-nowrap">{eng.advisor}</td>
                    <td className="px-4 py-3 font-semibold text-[#0A1F1C] whitespace-nowrap">{eng.amount}</td>
                    <td className="px-4 py-3">
                      <span className={`font-semibold text-[11px] ${eng.docs.split("/")[0] === eng.docs.split("/")[1] ? "text-[#0B6E4F]" : "text-[#C07A16]"}`}>
                        {eng.docs}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right sidebar: Alerts + Quick Actions */}
        <div className="space-y-4">
          {/* SLA Alerts */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#0A1F1C]/6 px-4 py-3.5">
              <AlertTriangle size={14} className="text-[#B3401F]" />
              <h3 className="font-semibold text-[#0A1F1C] text-[13px]">SLA Alerts</h3>
              <span className="ml-auto rounded-full bg-[#FBEEE9] px-2 py-0.5 text-[10px] font-bold text-[#B3401F]">
                {SLA_ALERTS.length}
              </span>
            </div>
            <div className="divide-y divide-[#0A1F1C]/5">
              {SLA_ALERTS.map(alert => (
                <div key={alert.id} className="px-4 py-3 hover:bg-[#F7F9F8] cursor-pointer transition-colors">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className="text-[12px] font-semibold text-[#0A1F1C]">{alert.client}</p>
                    <SLADot sla={alert.sla} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#0A1F1C]/40">
                    <span>{alert.type} · {alert.id}</span>
                    <span style={{ color: alert.sla === "breached" ? C.red : C.amber }}>{alert.hours}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Document queue */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#0A1F1C]/6 px-4 py-3.5">
              <FolderOpen size={14} className="text-[#C07A16]" />
              <h3 className="font-semibold text-[#0A1F1C] text-[13px]">Doc Verification Queue</h3>
              <span className="ml-auto rounded-full bg-[#FFF4E0] px-2 py-0.5 text-[10px] font-bold text-[#C07A16]">
                {DOC_QUEUE.length}
              </span>
            </div>
            <div className="divide-y divide-[#0A1F1C]/5">
              {DOC_QUEUE.map((doc, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-3 hover:bg-[#F7F9F8] cursor-pointer transition-colors">
                  <div>
                    <p className="text-[12px] font-semibold text-[#0A1F1C]">{doc.client}</p>
                    <p className="text-[10px] text-[#0A1F1C]/40">{doc.docType} · {doc.engagement}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#0A1F1C]/35">Wait: {doc.wait}</span>
                    <button className="rounded-lg bg-[#0B6E4F] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#09573F] transition-colors">
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-[#0A1F1C]/6 px-4 py-3">
              <button className="text-[11px] font-semibold text-[#0B6E4F] hover:underline">View all 7 pending →</button>
            </div>
          </div>

          {/* Quick actions */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 shadow-sm">
            <h3 className="font-semibold text-[#0A1F1C] text-[13px] mb-3">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { icon: Plus,         label: "New engagement",     color: C.green  },
                { icon: UserPlus,     label: "Add client",         color: C.navy   },
                { icon: Send,         label: "Send reminders",     color: C.amber  },
                { icon: Download,     label: "Export report",      color: C.purple },
                { icon: Calendar,     label: "View compliance",    color: C.teal   },
                { icon: BarChart2,    label: "Revenue report",     color: C.navy   },
              ].map(({ icon: Icon, label, color }) => (
                <button key={label}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-[#0A1F1C]/8 px-2 py-3 text-center text-[10px] font-semibold text-[#0A1F1C]/60 hover:border-[#0A1F1C]/20 hover:bg-[#F7F9F8] transition-all">
                  <Icon size={15} style={{ color }} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── 6. ADVISOR WORKLOAD ── */}
      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
          <div>
            <h3 className="font-semibold text-[#0A1F1C]">Advisor Workload</h3>
            <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Active cases vs capacity</p>
          </div>
          <button className="text-[12px] font-semibold text-[#0B6E4F] hover:underline">Manage advisors →</button>
        </div>
        <div className="divide-y divide-[#0A1F1C]/5">
          {ADVISORS.map(adv => {
            const pct = Math.round((adv.cases / adv.max) * 100);
            const barColor = pct >= 90 ? C.red : pct >= 70 ? C.amber : C.green;
            const isNearFull = pct >= 90;
            return (
              <div key={adv.name} className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#F7F9F8] transition-colors">
                {/* Avatar */}
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-[11px] text-[#0B6E4F]"
                  style={{ background: C.green + "12" }}>
                  {adv.initials}
                </div>
                {/* Name + dept */}
                <div className="w-40 shrink-0 hidden sm:block">
                  <p className="text-[13px] font-semibold text-[#0A1F1C]">{adv.name}</p>
                  <p className="text-[10px] text-[#0A1F1C]/40">{adv.dept} · {adv.location}</p>
                </div>
                {/* Bar */}
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-[#0A1F1C]">{adv.cases} cases</span>
                    <span className="text-[10px] text-[#0A1F1C]/35">of {adv.max} max</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#0A1F1C]/6">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                  </div>
                </div>
                {/* Pct */}
                <div className="w-12 text-right shrink-0">
                  <span className="text-[12px] font-bold" style={{ color: barColor }}>{pct}%</span>
                </div>
                {/* Alert if near full */}
                {isNearFull && (
                  <AlertCircle size={14} className="shrink-0" style={{ color: C.red }} title="At capacity" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 7+8. ACTIVITY FEED + COMPLIANCE SNAPSHOT ── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Activity feed */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
            <div>
              <h3 className="font-semibold text-[#0A1F1C]">Activity Feed</h3>
              <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">All advisor and system actions today</p>
            </div>
            <Activity size={15} className="text-[#0A1F1C]/30" />
          </div>
          <div className="px-5 py-2">
            {ACTIVITY.map((item, i) => (
              <div key={i} className="flex gap-3 py-3 border-b border-[#0A1F1C]/5 last:border-0">
                {/* Timeline dot */}
                <div className="flex flex-col items-center">
                  <div className="h-5 w-5 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: item.color + "15" }}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: item.color }} />
                  </div>
                  {i < ACTIVITY.length - 1 && (
                    <div className="mt-0.5 w-px flex-1 bg-[#0A1F1C]/6" style={{ minHeight: "1rem" }} />
                  )}
                </div>
                {/* Content */}
                <div className="flex-1 min-w-0 pb-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12px] leading-snug text-[#0A1F1C]">
                      <span className="font-semibold">{item.actor}</span>
                      {" "}<span className="text-[#0A1F1C]/50">{item.action}</span>
                      {" "}<span className="font-medium" style={{ color: item.color }}>{item.target}</span>
                    </p>
                    <span className="shrink-0 text-[10px] text-[#0A1F1C]/30 whitespace-nowrap">{item.time}</span>
                  </div>
                  <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Compliance snapshot */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
            <div>
              <h3 className="font-semibold text-[#0A1F1C]">Compliance Snapshot</h3>
              <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Upcoming & overdue obligations</p>
            </div>
            <button className="text-[12px] font-semibold text-[#0B6E4F] hover:underline">View calendar →</button>
          </div>

          {/* Summary pills */}
          <div className="flex gap-3 px-5 py-4 border-b border-[#0A1F1C]/5">
            {[
              { label: "Overdue",    count: 1, color: C.red,   bg: "#FBEEE9" },
              { label: "Due <7d",   count: 1, color: C.amber,  bg: "#FFF4E0" },
              { label: "Due 7-30d", count: 1, color: C.navy,   bg: "#EEF3FA" },
              { label: "Upcoming",  count: 1, color: C.green,  bg: "#E8F5F0" },
            ].map(({ label, count, color, bg }) => (
              <div key={label} className="flex-1 rounded-xl p-2.5 text-center" style={{ background: bg }}>
                <p className="font-serif text-xl font-bold" style={{ color }}>{count}</p>
                <p className="text-[10px] font-semibold" style={{ color }}>{label}</p>
              </div>
            ))}
          </div>

          {/* Obligation rows */}
          <div className="divide-y divide-[#0A1F1C]/5">
            {COMPLIANCE_SNAPSHOT.map((obl, i) => {
              const isOverdue = obl.daysLeft < 0;
              const isDueSoon = obl.daysLeft >= 0 && obl.daysLeft <= 14;
              const urgencyColor = isOverdue ? C.red : isDueSoon ? C.amber : C.green;
              return (
                <div key={i} className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#F7F9F8] transition-colors cursor-pointer">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: urgencyColor + "12" }}>
                    <Calendar size={14} style={{ color: urgencyColor }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-semibold text-[#0A1F1C]">{obl.client}</p>
                    <p className="text-[10px] text-[#0A1F1C]/45">{obl.type}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-bold" style={{ color: urgencyColor }}>
                      {isOverdue ? `${Math.abs(obl.daysLeft)}d overdue` : `${obl.daysLeft}d left`}
                    </p>
                    <p className="text-[10px] text-[#0A1F1C]/35">Due {obl.due}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button className="rounded-lg border border-[#0A1F1C]/10 px-2 py-1 text-[10px] font-semibold text-[#0A1F1C]/55 hover:border-[#0B6E4F]/25 hover:text-[#0B6E4F] transition-colors whitespace-nowrap">
                      <Send size={9} className="inline mr-0.5" /> Remind
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t border-[#0A1F1C]/6 px-5 py-3">
            <button className="text-[11px] font-semibold text-[#0B6E4F] hover:underline">
              View all {COMPLIANCE_SNAPSHOT.length + 2} obligations →
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   FULL PAGE SHELL
══════════════════════════════════════════════════════════ */
export default function AdminDashboardPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeModule, setActiveModule] = useState("dashboard");

  return (
    <div className="flex h-screen overflow-hidden font-sans antialiased" style={{ background: "#F0F2F1" }}>

      {/* ── SIDEBAR ── */}
      <aside className="flex flex-col shrink-0 transition-all duration-300"
        style={{ width: sidebarOpen ? "240px" : "64px", background: C.sidebarBg }}>

        {/* Logo */}
        <div className="flex h-16 items-center gap-3 border-b border-white/8 px-4">
          <a href="/" className="flex items-center space-x-2 shrink-0">
            <img src={Logo} className="w-16 rounded-md" />
          </a>
          {/* <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B6E4F] font-serif text-sm font-bold text-white">F</span>
          {sidebarOpen && (
            <div className="min-w-0 flex-1">
              <p className="font-serif text-[15px] font-semibold text-white truncate">Formation</p>
              <p className="text-[10px] text-white/35 font-semibold uppercase tracking-wider">Admin Portal</p>
            </div>
          )} */}
          <button onClick={() => setSidebarOpen(v => !v)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/35 hover:bg-white/8 hover:text-white transition-colors ml-auto">
            <Menu size={15} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 space-y-0.5 px-2">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button key={item.id} onClick={() => setActiveModule(item.id)}
                title={!sidebarOpen ? item.label : undefined}
                className="relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all"
                style={{ background: isActive ? "#373461" : "transparent" }}>
                <Icon size={17} style={{ color: isActive ? "white" : "rgba(255,255,255,0.55)", flexShrink: 0 }} />
                {sidebarOpen && (
                  <span className="flex-1 truncate text-[13px] font-semibold"
                    style={{ color: isActive ? "white" : "rgba(255,255,255,0.65)" }}>
                    {item.label}
                  </span>
                )}
                {item.badge && sidebarOpen && (
                  <span className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                    style={{ background: (item.badgeColor ?? "#373461") + "30", color: item.badgeColor ?? "#373461" }}>
                    {item.badge}
                  </span>
                )}
                {item.badge && !sidebarOpen && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                    style={{ background: item.badgeColor ?? "#373461" }}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Profile */}
        <div className="border-t border-white/8 p-3">
          <div className={`flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/6 cursor-pointer transition-colors ${!sidebarOpen ? "justify-center" : ""}`}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B6E4F]/40 text-[10px] font-bold text-white">AO</div>
            {sidebarOpen && (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold text-white truncate">Adewale Okafor</p>
                  <p className="text-[10px] text-white/35">Super Admin</p>
                </div>
                <LogOut size={14} className="shrink-0 text-white/25 hover:text-white/60 transition-colors" />
              </>
            )}
          </div>
        </div>
      </aside>

      {/* ── MAIN AREA ── */}
      <div className="flex flex-1 flex-col overflow-hidden">

        {/* Top bar */}
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-[#0A1F1C]/8 bg-white px-6 shadow-sm">
          <div>
            <h1 className="font-serif text-[17px] font-semibold text-[#0A1F1C]">Dashboard</h1>
            <p className="text-[11px] text-[#0A1F1C]/35">
              {new Date().toLocaleDateString("en-NG", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </p>
          </div>
          <div className="relative flex-1 max-w-sm ml-4 hidden md:block">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30" />
            <input placeholder="Search clients, engagements, IDs…"
              className="w-full rounded-xl border border-[#0A1F1C]/10 bg-[#F7F9F8] py-2 pl-9 pr-4 text-[13px] outline-none focus:border-[#0B6E4F]/40 focus:bg-white transition-colors" />
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <button className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/50 hover:border-[#0B6E4F]/25 hover:text-[#0B6E4F] transition-colors">
              <Bell size={16} />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#B3401F] text-[9px] font-bold text-white">3</span>
            </button>
            <button className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/50 hover:border-[#0B6E4F]/25 hover:text-[#0B6E4F] transition-colors">
              <Settings size={16} />
            </button>
            <div className="h-8 w-px bg-[#0A1F1C]/8" />
            <div className="flex items-center gap-2 cursor-pointer group">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B6E4F]/12 text-[11px] font-bold text-[#0B6E4F]">AO</div>
              <ChevronDown size={13} className="text-[#0A1F1C]/30 group-hover:text-[#0A1F1C]/60 transition-colors" />
            </div>
          </div>
        </header>

        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 border-b border-[#0A1F1C]/6 bg-white/60 px-6 py-2">
          <span className="text-[11px] text-[#0A1F1C]/35">Formation Admin</span>
          <ChevronRight size={11} className="text-[#0A1F1C]/25" />
          <span className="text-[11px] font-semibold text-[#0B6E4F]">Dashboard</span>
        </div>

        {/* Scrollable content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl">
            <DashboardOverview />
          </div>
        </main>
      </div>
    </div>
  );
}