import React, { useState, useMemo } from "react";
import {
  LayoutDashboard, FileText, Users, FolderOpen, CreditCard,
  Calendar, UserCog, Settings, Bell, Search, ChevronDown,
  LogOut, Menu, X, ArrowRight, ArrowUpRight, AlertTriangle,
  CheckCircle2, Clock, TrendingUp, TrendingDown, Eye,
  MoreHorizontal, Filter, Download, Plus, RefreshCw,
  Shield, Zap, Mail, Phone, MapPin, Check, Star, Briefcase,
  ChevronRight, Building2, Award, Circle, XCircle,
  AlertCircle, BarChart2, PieChart, Activity, Inbox,
  Send, Stamp, Globe2, Pencil, Trash2, Lock, Unlock,
  ChevronUp, SlidersHorizontal, ChevronLeft, UserPlus,
  Receipt, BookOpen, Layers,
} from "lucide-react";

/**
 * Formation — Admin Dashboard
 * Full admin layout with sidebar navigation and 8 module views:
 * Dashboard · Engagements · Clients · Documents · Payments
 * Compliance · Advisors · Settings
 */

/* ══════════════════════════════════════════════════════════
   DESIGN TOKENS
══════════════════════════════════════════════════════════ */
const C = {
  sidebarBg:  "#0A1F1C",
  contentBg:  "#F0F2F1",
  cardBg:     "#FFFFFF",
  green:      "#373461",
  gold:       "#D4A954",
  navy:       "#1A3A5C",
  red:        "#B3401F",
  purple:     "#7B2D8B",
  amber:      "#C07A16",
  teal:       "#2D6A4F",
  text:       "#0A1F1C",
  muted:      "rgba(10,31,28,0.50)",
  border:     "rgba(10,31,28,0.09)",
  sideText:   "rgba(255,255,255,0.65)",
  sideActive: "rgba(255,255,255,0.95)",
};

/* ══════════════════════════════════════════════════════════
   MOCK DATA
══════════════════════════════════════════════════════════ */
const MOCK_ENGAGEMENTS = [
  { id: "ENG-001", client: "Adaeze Okonkwo",      type: "Private Ltd",        status: "cac_processing",    advisor: "Chidinma N.", amount: "₦65,000", paid: true,  sla: "on_track", date: "12 Jun 2025", docs: 4, docsReq: 4 },
  { id: "ENG-002", client: "Babatunde Lawal",      type: "Business Name",      status: "documents_requested",advisor: "Tochukwu E.", amount: "₦15,000", paid: true,  sla: "at_risk",  date: "10 Jun 2025", docs: 0, docsReq: 2 },
  { id: "ENG-003", client: "Fatima Aliyu",         type: "NGO/Trustee",        status: "payment_received",  advisor: "Chidinma N.", amount: "₦90,000", paid: true,  sla: "on_track", date: "9 Jun 2025",  docs: 0, docsReq: 6 },
  { id: "ENG-004", client: "Emeka Igwe",           type: "Private Ltd",        status: "cac_approved",      advisor: "Aisha M.",    amount: "₦65,000", paid: true,  sla: "on_track", date: "5 Jun 2025",  docs: 4, docsReq: 4 },
  { id: "ENG-005", client: "Ngozi Kalu",           type: "Trademark",          status: "cac_submitted",     advisor: "Tochukwu E.", amount: "₦55,000", paid: true,  sla: "breached", date: "1 Jun 2025",  docs: 3, docsReq: 3 },
  { id: "ENG-006", client: "Olumide Adeyemi",      type: "LLP",                status: "documents_received",advisor: "Aisha M.",    amount: "₦85,000", paid: true,  sla: "on_track", date: "8 Jun 2025",  docs: 5, docsReq: 5 },
  { id: "ENG-007", client: "Tunde Fashola Ltd",    type: "Private Ltd",        status: "pending_payment",   advisor: "Chidinma N.", amount: "₦65,000", paid: false, sla: "on_track", date: "11 Jun 2025", docs: 0, docsReq: 4 },
  { id: "ENG-008", client: "Kemi Adeyemi",         type: "Business Name",      status: "completed",         advisor: "Tochukwu E.", amount: "₦15,000", paid: true,  sla: "on_track", date: "3 Jun 2025",  docs: 2, docsReq: 2 },
];

const MOCK_CLIENTS = [
  { id: "CLT-001", name: "Adaeze Okonkwo",   email: "adaeze@adafood.ng",      phone: "+234 812 345 6789", kyc: "verified",  engagements: 2, location: "Lagos",      created: "12 Jun 2025", ltv: "₦130,000" },
  { id: "CLT-002", name: "Babatunde Lawal",  email: "blawal@techhub.ng",      phone: "+234 803 456 7890", kyc: "pending",   engagements: 1, location: "Lagos",      created: "10 Jun 2025", ltv: "₦15,000"  },
  { id: "CLT-003", name: "Fatima Aliyu",     email: "fatima@faithfound.org",  phone: "+234 805 678 9012", kyc: "submitted", engagements: 1, location: "Abuja",      created: "9 Jun 2025",  ltv: "₦90,000"  },
  { id: "CLT-004", name: "Emeka Igwe",       email: "emeka@igwecreatives.ng", phone: "+234 701 234 5678", kyc: "verified",  engagements: 3, location: "Lagos",      created: "5 Jun 2025",  ltv: "₦205,000" },
  { id: "CLT-005", name: "Ngozi Kalu",       email: "ngozi@kaluops.com",      phone: "+234 806 789 0123", kyc: "verified",  engagements: 1, location: "PH",         created: "1 Jun 2025",  ltv: "₦55,000"  },
  { id: "CLT-006", name: "Olumide Adeyemi",  email: "olumide@advconsult.ng",  phone: "+234 902 345 6789", kyc: "verified",  engagements: 2, location: "Abuja",      created: "8 Jun 2025",  ltv: "₦110,000" },
];

const MOCK_DOCUMENTS = [
  { id: "DOC-001", client: "Babatunde Lawal",   type: "National ID",    engagement: "ENG-002", uploaded: "10 Jun 2025 14:32", size: "1.2 MB", status: "pending"  },
  { id: "DOC-002", client: "Fatima Aliyu",      type: "Utility Bill",   engagement: "ENG-003", uploaded: "9 Jun 2025 11:14",  size: "0.8 MB", status: "pending"  },
  { id: "DOC-003", client: "Fatima Aliyu",      type: "National ID",    engagement: "ENG-003", uploaded: "9 Jun 2025 11:15",  size: "2.1 MB", status: "pending"  },
  { id: "DOC-004", client: "Olumide Adeyemi",   type: "Utility Bill",   engagement: "ENG-006", uploaded: "8 Jun 2025 09:40",  size: "1.5 MB", status: "approved" },
  { id: "DOC-005", client: "Adaeze Okonkwo",    type: "Passport",       engagement: "ENG-001", uploaded: "7 Jun 2025 16:22",  size: "3.4 MB", status: "approved" },
];

const MOCK_PAYMENTS = [
  { id: "PAY-001", client: "Adaeze Okonkwo",  engagement: "ENG-001", amount: "₦65,000",  provider: "Paystack", status: "success", type: "Full",     date: "12 Jun 2025", ref: "FORM_ENG001_1718" },
  { id: "PAY-002", client: "Babatunde Lawal", engagement: "ENG-002", amount: "₦15,000",  provider: "Paystack", status: "success", type: "Full",     date: "10 Jun 2025", ref: "FORM_ENG002_1716" },
  { id: "PAY-003", client: "Fatima Aliyu",    engagement: "ENG-003", amount: "₦54,000",  provider: "Paystack", status: "success", type: "Deposit",  date: "9 Jun 2025",  ref: "FORM_ENG003_1714" },
  { id: "PAY-004", client: "Tunde Fashola",   engagement: "ENG-007", amount: "₦65,000",  provider: "Paystack", status: "pending", type: "Full",     date: "11 Jun 2025", ref: "FORM_ENG007_1719" },
  { id: "PAY-005", client: "Kemi Adeyemi",    engagement: "ENG-008", amount: "₦15,000",  provider: "Bank",     status: "success", type: "Full",     date: "3 Jun 2025",  ref: "BANK_TRF_0301"    },
];

const MOCK_OBLIGATIONS = [
  { id: "OBL-001", client: "Emeka Igwe",     type: "Annual Returns",  dueDate: "2025-07-15", status: "upcoming",  daysLeft: 32 },
  { id: "OBL-002", client: "Ngozi Kalu",     type: "VAT Return",      dueDate: "2025-06-21", status: "due_soon",  daysLeft: 8  },
  { id: "OBL-003", client: "Adaeze Okonkwo", type: "PAYE Remittance", dueDate: "2025-06-10", status: "overdue",   daysLeft: -3 },
  { id: "OBL-004", client: "Olumide Adeyemi",type: "Annual Returns",  dueDate: "2025-08-20", status: "upcoming",  daysLeft: 68 },
  { id: "OBL-005", client: "Babatunde Lawal",type: "TCC Renewal",     dueDate: "2025-07-01", status: "due_soon",  daysLeft: 18 },
];

const MOCK_ADVISORS = [
  { id: "ADV-001", name: "Chidinma Nwosu",  role: "Head of Corporate Services", dept: "Corporate Services", location: "Lagos",  status: "active", cases: 12, max: 20, email: "chidinma@formation.ng" },
  { id: "ADV-002", name: "Tochukwu Eze",   role: "Senior Corporate Secretary",  dept: "Corporate Services", location: "Lagos",  status: "active", cases: 9,  max: 20, email: "tochukwu@formation.ng" },
  { id: "ADV-003", name: "Aisha Musa",     role: "Compliance Officer",          dept: "Corporate Services", location: "Abuja",  status: "active", cases: 7,  max: 15, email: "aisha@formation.ng"    },
  { id: "ADV-004", name: "Fatima Aliyu",   role: "Director of Client Advisory", dept: "Advisory",           location: "Abuja",  status: "active", cases: 5,  max: 12, email: "fatima@formation.ng"   },
  { id: "ADV-005", name: "Ngozi Kalu",     role: "Head of Operations",          dept: "Operations",         location: "Lagos",  status: "active", cases: 3,  max: 20, email: "ngozi@formation.ng"    },
];

/* ══════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════ */
const STATUS_META = {
  draft:               { label: "Draft",               bg: "#F0F2F1", color: "#5A6B68" },
  pending_payment:     { label: "Pending Payment",      bg: "#FFF4E0", color: "#C07A16" },
  payment_received:    { label: "Payment Received",     bg: "#E8F5F0", color: "#373461" },
  documents_requested: { label: "Docs Requested",       bg: "#EEF3FA", color: "#1A3A5C" },
  documents_received:  { label: "Docs Received",        bg: "#EEF3FA", color: "#1A3A5C" },
  cac_submitted:       { label: "CAC Submitted",        bg: "#F3ECF9", color: "#7B2D8B" },
  cac_processing:      { label: "CAC Processing",       bg: "#F3ECF9", color: "#7B2D8B" },
  cac_approved:        { label: "CAC Approved",         bg: "#E8F5F0", color: "#373461" },
  cac_rejected:        { label: "CAC Rejected",         bg: "#FBEEE9", color: "#B3401F" },
  completed:           { label: "Completed",            bg: "#E8F5F0", color: "#373461" },
  cancelled:           { label: "Cancelled",            bg: "#F0F2F1", color: "#5A6B68" },
};

const KYC_META = {
  pending:   { label: "Pending",   color: "#C07A16", bg: "#FFF4E0" },
  submitted: { label: "Submitted", color: "#1A3A5C", bg: "#EEF3FA" },
  verified:  { label: "Verified",  color: "#373461", bg: "#E8F5F0" },
  rejected:  { label: "Rejected",  color: "#B3401F", bg: "#FBEEE9" },
};

const SLA_META = {
  on_track: { label: "On Track", color: "#373461", dot: "bg-[#373461]" },
  at_risk:  { label: "At Risk",  color: "#C07A16", dot: "bg-[#C07A16]" },
  breached: { label: "Breached", color: "#B3401F", dot: "bg-[#B3401F]" },
};

function StatusBadge({ status }) {
  const m = STATUS_META[status] ?? { label: status, bg: "#F0F2F1", color: "#5A6B68" };
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
      style={{ background: m.bg, color: m.color }}>
      {m.label}
    </span>
  );
}

function KYCBadge({ status }) {
  const m = KYC_META[status] ?? { label: status, color: "#5A6B68", bg: "#F0F2F1" };
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
      style={{ background: m.bg, color: m.color }}>
      {m.label}
    </span>
  );
}

function SLABadge({ sla }) {
  const m = SLA_META[sla] ?? SLA_META.on_track;
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: m.color }}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

function StatCard({ label, value, sub, icon: Icon, color, trend, trendLabel }) {
  const up = trend > 0;
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between mb-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: color + "15" }}>
          <Icon size={18} style={{ color }} />
        </span>
        {trend !== undefined && (
          <span className={`flex items-center gap-1 text-[11px] font-semibold ${up ? "text-[#373461]" : "text-[#B3401F]"}`}>
            {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      <p className="font-serif text-2xl font-bold text-[#0A1F1C]">{value}</p>
      <p className="mt-0.5 text-[12px] font-semibold text-[#0A1F1C]">{label}</p>
      {sub && <p className="mt-0.5 text-[11px] text-[#0A1F1C]/40">{sub}</p>}
    </div>
  );
}

function SectionHeader({ title, sub, action, actionLabel, actionIcon: ActionIcon }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <div>
        <h2 className="font-serif text-lg font-semibold text-[#0A1F1C]">{title}</h2>
        {sub && <p className="text-[12px] text-[#0A1F1C]/45 mt-0.5">{sub}</p>}
      </div>
      {action && (
        <button onClick={action}
          className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/10 bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0A1F1C]/70 shadow-sm hover:border-[#373461]/30 hover:text-[#373461] transition-colors">
          {ActionIcon && <ActionIcon size={13} />}
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: DASHBOARD
══════════════════════════════════════════════════════════ */
function ModuleDashboard() {
  return (
    <div className="space-y-6">
      {/* Alert bar */}
      <div className="flex items-center gap-3 rounded-2xl border border-[#C07A16]/25 bg-[#FFF4E0] px-5 py-3.5">
        <AlertTriangle size={16} className="text-[#C07A16] shrink-0" />
        <p className="text-[13px] font-semibold text-[#C07A16]">
          3 engagements require your attention — 1 SLA breached, 2 documents awaiting verification.
        </p>
        <button className="ml-auto text-[12px] font-semibold text-[#C07A16] underline hover:no-underline whitespace-nowrap">
          View all
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Active Engagements" value="24"    sub="Across all advisors"   icon={FileText}   color={C.green}  trend={12} />
        <StatCard label="Pending Documents"  value="7"     sub="Awaiting verification" icon={FolderOpen} color={C.amber}  trend={-3} />
        <StatCard label="Revenue This Month" value="₦2.4M" sub="vs ₦1.9M last month"  icon={CreditCard} color={C.navy}   trend={26} />
        <StatCard label="SLA Breaches"       value="1"     sub="This month"            icon={AlertCircle}color={C.red}    trend={-50}/>
      </div>

      {/* Two-column: recent engagements + alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Recent engagements */}
        <div className="xl:col-span-2 rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
            <h3 className="font-semibold text-[#0A1F1C]">Recent Engagements</h3>
            <button className="text-[12px] font-semibold text-[#373461] hover:underline">View all →</button>
          </div>
          <div className="divide-y divide-[#0A1F1C]/5">
            {MOCK_ENGAGEMENTS.slice(0, 5).map(eng => (
              <div key={eng.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#F7F9F8] transition-colors cursor-pointer">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#373461]/10 text-[11px] font-bold text-[#373461]">
                  {eng.client.split(" ").map(w => w[0]).join("").slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-[#0A1F1C] truncate">{eng.client}</p>
                  <p className="text-[11px] text-[#0A1F1C]/45">{eng.type} · {eng.date}</p>
                </div>
                <StatusBadge status={eng.status} />
                <SLABadge sla={eng.sla} />
                <span className="text-[13px] font-semibold text-[#0A1F1C] whitespace-nowrap">{eng.amount}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Alerts sidebar */}
        <div className="space-y-4">
          {/* SLA alerts */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
            <div className="border-b border-[#0A1F1C]/6 px-5 py-3.5">
              <h3 className="font-semibold text-[#0A1F1C] flex items-center gap-2">
                <AlertTriangle size={14} className="text-[#C07A16]" /> SLA Alerts
              </h3>
            </div>
            <div className="divide-y divide-[#0A1F1C]/5">
              {MOCK_ENGAGEMENTS.filter(e => e.sla !== "on_track").map(eng => (
                <div key={eng.id} className="px-5 py-3 hover:bg-[#F7F9F8] cursor-pointer">
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] font-semibold text-[#0A1F1C]">{eng.client}</p>
                    <SLABadge sla={eng.sla} />
                  </div>
                  <p className="text-[11px] text-[#0A1F1C]/45 mt-0.5">{eng.type} · {eng.id}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Quick actions */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm p-4">
            <h3 className="font-semibold text-[#0A1F1C] mb-3 text-[13px]">Quick Actions</h3>
            <div className="space-y-2">
              {[
                { icon: Plus,        label: "New engagement",      color: C.green  },
                { icon: UserPlus,    label: "Add client",          color: C.navy   },
                { icon: CheckCircle2,label: "Verify documents (7)",color: C.amber  },
                { icon: Download,    label: "Export report",       color: C.purple },
              ].map(({ icon: Icon, label, color }) => (
                <button key={label}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-[#0A1F1C]/8 px-3.5 py-2.5 text-[12px] font-semibold text-[#0A1F1C]/70 hover:border-[#373461]/25 hover:bg-[#F7F9F8] transition-all">
                  <Icon size={13} style={{ color }} /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Advisor workload */}
      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
        <div className="border-b border-[#0A1F1C]/6 px-5 py-4">
          <h3 className="font-semibold text-[#0A1F1C]">Advisor Workload</h3>
        </div>
        <div className="divide-y divide-[#0A1F1C]/5">
          {MOCK_ADVISORS.map(adv => {
            const pct = Math.round((adv.cases / adv.max) * 100);
            const barColor = pct >= 90 ? C.red : pct >= 70 ? C.amber : C.green;
            return (
              <div key={adv.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#373461]/12 text-[11px] font-bold text-[#373461]">
                  {adv.name.split(" ").map(w => w[0]).join("").slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[13px] font-semibold text-[#0A1F1C]">{adv.name}</p>
                    <p className="text-[11px] text-[#0A1F1C]/45">{adv.cases}/{adv.max} cases</p>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#0A1F1C]/8">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                  </div>
                </div>
                <span className="text-[11px] font-semibold whitespace-nowrap" style={{ color: barColor }}>{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: ENGAGEMENTS
══════════════════════════════════════════════════════════ */
function ModuleEngagements() {
  const [view, setView] = useState("list"); // list | kanban
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = MOCK_ENGAGEMENTS.filter(e => {
    const matchStatus = filterStatus === "all" || e.status === filterStatus;
    const matchSearch = !search || e.client.toLowerCase().includes(search.toLowerCase()) || e.id.includes(search);
    return matchStatus && matchSearch;
  });

  const KANBAN_COLS = [
    { status: "payment_received",    label: "Payment Received" },
    { status: "documents_requested", label: "Docs Requested"   },
    { status: "documents_received",  label: "Docs Received"    },
    { status: "cac_submitted",       label: "CAC Submitted"    },
    { status: "cac_processing",      label: "CAC Processing"   },
    { status: "cac_approved",        label: "Approved"         },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/35" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by client, ID…"
            className="w-full rounded-xl border border-[#0A1F1C]/10 bg-white py-2.5 pl-9 pr-4 text-[13px] outline-none focus:border-[#373461]/40 focus:ring-2 focus:ring-[#373461]/10" />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="rounded-xl border border-[#0A1F1C]/10 bg-white px-3.5 py-2.5 text-[13px] outline-none focus:border-[#373461]/40 appearance-none cursor-pointer pr-8">
          <option value="all">All statuses</option>
          {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <div className="flex rounded-xl border border-[#0A1F1C]/10 bg-white overflow-hidden">
          {[["list","List"],["kanban","Kanban"]].map(([v, l]) => (
            <button key={v} onClick={() => setView(v)}
              className="px-4 py-2.5 text-[12px] font-semibold transition-colors"
              style={{ background: view === v ? C.green : "transparent", color: view === v ? "white" : C.muted }}>
              {l}
            </button>
          ))}
        </div>
        <button className="flex items-center gap-2 rounded-xl bg-[#373461] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#09573F] transition-colors">
          <Plus size={14} /> New
        </button>
      </div>

      {view === "list" ? (
        /* List view */
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-[#0A1F1C]/6 bg-[#F7F9F8]">
                {["ID","Client","Type","Status","SLA","Advisor","Amount","Docs",""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/40">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0A1F1C]/5">
              {filtered.map(eng => (
                <tr key={eng.id} className="hover:bg-[#F7F9F8] transition-colors cursor-pointer">
                  <td className="px-4 py-3 font-mono text-[11px] text-[#0A1F1C]/50">{eng.id}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 shrink-0 rounded-full bg-[#373461]/12 flex items-center justify-center text-[9px] font-bold text-[#373461]">
                        {eng.client.split(" ").map(w=>w[0]).join("").slice(0,2)}
                      </div>
                      <span className="font-semibold text-[#0A1F1C] whitespace-nowrap">{eng.client}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#0A1F1C]/65 whitespace-nowrap">{eng.type}</td>
                  <td className="px-4 py-3"><StatusBadge status={eng.status} /></td>
                  <td className="px-4 py-3"><SLABadge sla={eng.sla} /></td>
                  <td className="px-4 py-3 text-[#0A1F1C]/65 whitespace-nowrap">{eng.advisor}</td>
                  <td className="px-4 py-3">
                    <span className={`font-semibold ${eng.paid ? "text-[#373461]" : "text-[#C07A16]"}`}>{eng.amount}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] font-semibold ${eng.docs === eng.docsReq ? "text-[#373461]" : "text-[#C07A16]"}`}>
                      {eng.docs}/{eng.docsReq}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button className="rounded-lg p-1.5 hover:bg-[#0A1F1C]/6 text-[#0A1F1C]/35"><MoreHorizontal size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-[13px] text-[#0A1F1C]/35">No engagements match your filters.</div>
          )}
        </div>
      ) : (
        /* Kanban view */
        <div className="flex gap-4 overflow-x-auto pb-2">
          {KANBAN_COLS.map(col => {
            const cards = MOCK_ENGAGEMENTS.filter(e => e.status === col.status);
            const m = STATUS_META[col.status];
            return (
              <div key={col.status} className="flex-shrink-0 w-64">
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: m?.color }} />
                    <span className="text-[12px] font-bold text-[#0A1F1C]/65">{col.label}</span>
                  </div>
                  <span className="rounded-full bg-[#0A1F1C]/8 px-2 py-0.5 text-[10px] font-bold text-[#0A1F1C]/45">{cards.length}</span>
                </div>
                <div className="space-y-3">
                  {cards.length === 0 && (
                    <div className="rounded-xl border border-dashed border-[#0A1F1C]/12 py-6 text-center text-[11px] text-[#0A1F1C]/25">Empty</div>
                  )}
                  {cards.map(eng => (
                    <div key={eng.id} className="rounded-xl border border-[#0A1F1C]/8 bg-white p-3.5 shadow-sm hover:shadow-md cursor-pointer transition-shadow">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-[10px] text-[#0A1F1C]/35">{eng.id}</span>
                        <SLABadge sla={eng.sla} />
                      </div>
                      <p className="text-[13px] font-semibold text-[#0A1F1C]">{eng.client}</p>
                      <p className="text-[11px] text-[#0A1F1C]/45 mt-0.5">{eng.type}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-[#373461]">{eng.amount}</span>
                        <span className="text-[10px] text-[#0A1F1C]/35">{eng.advisor}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: CLIENTS
══════════════════════════════════════════════════════════ */
function ModuleClients() {
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [selected, setSelected] = useState(null);

  const filtered = MOCK_CLIENTS.filter(c => {
    const matchKyc = kycFilter === "all" || c.kyc === kycFilter;
    const matchSearch = !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.email.includes(search);
    return matchKyc && matchSearch;
  });

  if (selected) {
    const client = MOCK_CLIENTS.find(c => c.id === selected);
    const clientEngs = MOCK_ENGAGEMENTS.filter(e => e.client.split(" ")[0] === client.name.split(" ")[0]);
    return (
      <div className="space-y-5">
        <button onClick={() => setSelected(null)}
          className="flex items-center gap-2 text-[13px] font-semibold text-[#373461] hover:text-[#09573F] transition-colors">
          <ChevronLeft size={15} /> Back to clients
        </button>

        {/* Client header */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#373461]/12 font-serif text-xl font-bold text-[#373461]">
              {client.name.split(" ").map(w=>w[0]).join("").slice(0,2)}
            </div>
            <div className="flex-1">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#0A1F1C]">{client.name}</h2>
                  <p className="text-[13px] text-[#0A1F1C]/50 mt-0.5">{client.id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <KYCBadge status={client.kyc} />
                  <button className="rounded-xl border border-[#0A1F1C]/10 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#0A1F1C]/65 hover:border-[#373461]/25 transition-colors">
                    <Pencil size={12} className="inline mr-1" /> Edit
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-4">
                {[{ icon: Mail, text: client.email }, { icon: Phone, text: client.phone }, { icon: MapPin, text: client.location }].map(({ icon: Icon, text }) => (
                  <span key={text} className="flex items-center gap-1.5 text-[12px] text-[#0A1F1C]/60">
                    <Icon size={12} className="text-[#373461]" /> {text}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#0A1F1C]/6 pt-5">
            {[
              { label: "Total Engagements", value: client.engagements },
              { label: "Lifetime Value",    value: client.ltv },
              { label: "Member Since",      value: client.created },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/35">{label}</p>
                <p className="mt-1 font-semibold text-[#0A1F1C]">{value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Engagements */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
          <div className="border-b border-[#0A1F1C]/6 px-5 py-4">
            <h3 className="font-semibold text-[#0A1F1C]">Engagements</h3>
          </div>
          {clientEngs.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[#0A1F1C]/35">No engagements yet.</p>
          ) : (
            <div className="divide-y divide-[#0A1F1C]/5">
              {clientEngs.map(eng => (
                <div key={eng.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="flex-1">
                    <p className="text-[13px] font-semibold text-[#0A1F1C]">{eng.type}</p>
                    <p className="text-[11px] text-[#0A1F1C]/45">{eng.id} · {eng.date}</p>
                  </div>
                  <StatusBadge status={eng.status} />
                  <span className="text-[13px] font-semibold text-[#0A1F1C]">{eng.amount}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/35" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search clients…"
            className="w-full rounded-xl border border-[#0A1F1C]/10 bg-white py-2.5 pl-9 pr-4 text-[13px] outline-none focus:border-[#373461]/40" />
        </div>
        <select value={kycFilter} onChange={e => setKycFilter(e.target.value)}
          className="rounded-xl border border-[#0A1F1C]/10 bg-white px-3.5 py-2.5 text-[13px] outline-none appearance-none cursor-pointer">
          <option value="all">All KYC</option>
          <option value="pending">Pending</option>
          <option value="submitted">Submitted</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
        <button className="flex items-center gap-2 rounded-xl bg-[#373461] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#09573F] transition-colors">
          <UserPlus size={14} /> Add client
        </button>
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-[#0A1F1C]/6 bg-[#F7F9F8]">
              {["Client","Email","Phone","Location","KYC","Engagements","LTV","Joined",""].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/40">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0A1F1C]/5">
            {filtered.map(client => (
              <tr key={client.id} className="hover:bg-[#F7F9F8] transition-colors cursor-pointer" onClick={() => setSelected(client.id)}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 shrink-0 rounded-full bg-[#373461]/12 flex items-center justify-center text-[10px] font-bold text-[#373461]">
                      {client.name.split(" ").map(w=>w[0]).join("").slice(0,2)}
                    </div>
                    <div>
                      <p className="font-semibold text-[#0A1F1C]">{client.name}</p>
                      <p className="text-[10px] text-[#0A1F1C]/35">{client.id}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-[#0A1F1C]/65">{client.email}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/65 whitespace-nowrap">{client.phone}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/65">{client.location}</td>
                <td className="px-4 py-3"><KYCBadge status={client.kyc} /></td>
                <td className="px-4 py-3 text-center font-semibold text-[#0A1F1C]">{client.engagements}</td>
                <td className="px-4 py-3 font-semibold text-[#373461]">{client.ltv}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/45 whitespace-nowrap">{client.created}</td>
                <td className="px-4 py-3">
                  <button className="rounded-lg p-1.5 hover:bg-[#0A1F1C]/6 text-[#0A1F1C]/35"><MoreHorizontal size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: DOCUMENTS
══════════════════════════════════════════════════════════ */
function ModuleDocuments() {
  const [filter, setFilter] = useState("pending");
  const filtered = filter === "all" ? MOCK_DOCUMENTS : MOCK_DOCUMENTS.filter(d => d.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-[#0A1F1C]/10 bg-white overflow-hidden">
          {[["pending","Pending Review"],["approved","Approved"],["all","All"]].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className="px-4 py-2.5 text-[12px] font-semibold transition-colors"
              style={{ background: filter === v ? C.green : "transparent", color: filter === v ? "white" : C.muted }}>
              {l}
              <span className="ml-1.5 opacity-70">
                ({v === "all" ? MOCK_DOCUMENTS.length : MOCK_DOCUMENTS.filter(d => d.status === v).length})
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-[#0A1F1C]/6 bg-[#F7F9F8]">
              {["Document","Client","Engagement","Uploaded","Size","Status","Actions"].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/40">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0A1F1C]/5">
            {filtered.map(doc => (
              <tr key={doc.id} className="hover:bg-[#F7F9F8] transition-colors">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1A3A5C]/10">
                      <FolderOpen size={14} className="text-[#1A3A5C]" />
                    </div>
                    <div>
                      <p className="font-semibold text-[#0A1F1C]">{doc.type}</p>
                      <p className="text-[10px] text-[#0A1F1C]/35">{doc.id}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-semibold text-[#0A1F1C]">{doc.client}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#0A1F1C]/50">{doc.engagement}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/50 whitespace-nowrap">{doc.uploaded}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/50">{doc.size}</td>
                <td className="px-4 py-3">
                  {doc.status === "pending" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#C07A16]">
                      <Clock size={10} /> Pending
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#373461]">
                      <CheckCircle2 size={10} /> Approved
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button className="flex items-center gap-1 rounded-lg border border-[#0A1F1C]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#0A1F1C]/60 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                      <Eye size={11} /> View
                    </button>
                    {doc.status === "pending" && (
                      <>
                        <button className="flex items-center gap-1 rounded-lg bg-[#373461] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#09573F] transition-colors">
                          <Check size={11} /> Approve
                        </button>
                        <button className="flex items-center gap-1 rounded-lg bg-[#B3401F] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 transition-colors">
                          <X size={11} /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-[13px] text-[#0A1F1C]/35">No documents in this category.</div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: PAYMENTS
══════════════════════════════════════════════════════════ */
function ModulePayments() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Revenue"       value="₦2.4M"  sub="This month"      icon={CreditCard}  color={C.green}  trend={26} />
        <StatCard label="Successful Payments" value="47"     sub="This month"      icon={CheckCircle2}color={C.navy}   trend={14} />
        <StatCard label="Pending Payments"    value="3"      sub="Awaiting action" icon={Clock}       color={C.amber}  trend={0}  />
        <StatCard label="Refunds Issued"      value="1"      sub="This month"      icon={RefreshCw}   color={C.red}    trend={0}  />
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
          <h3 className="font-semibold text-[#0A1F1C]">All Transactions</h3>
          <button className="flex items-center gap-2 rounded-xl border border-[#0A1F1C]/10 px-3.5 py-2 text-[12px] font-semibold text-[#0A1F1C]/60 hover:border-[#373461]/25 transition-colors">
            <Download size={13} /> Export CSV
          </button>
        </div>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-[#0A1F1C]/6 bg-[#F7F9F8]">
              {["Reference","Client","Engagement","Amount","Type","Provider","Status","Date",""].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/40">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0A1F1C]/5">
            {MOCK_PAYMENTS.map(pay => (
              <tr key={pay.id} className="hover:bg-[#F7F9F8] transition-colors">
                <td className="px-4 py-3 font-mono text-[11px] text-[#0A1F1C]/50">{pay.ref}</td>
                <td className="px-4 py-3 font-semibold text-[#0A1F1C]">{pay.client}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#0A1F1C]/50">{pay.engagement}</td>
                <td className="px-4 py-3 font-semibold text-[#0A1F1C]">{pay.amount}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/60">{pay.type}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full border border-[#0A1F1C]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0A1F1C]/50">{pay.provider}</span>
                </td>
                <td className="px-4 py-3">
                  {pay.status === "success" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#373461]">
                      <CheckCircle2 size={10} /> Success
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#C07A16]">
                      <Clock size={10} /> Pending
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-[#0A1F1C]/50 whitespace-nowrap">{pay.date}</td>
                <td className="px-4 py-3">
                  {pay.status === "pending" && pay.provider === "Bank" && (
                    <button className="rounded-lg bg-[#373461] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#09573F] transition-colors">
                      Confirm
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: COMPLIANCE
══════════════════════════════════════════════════════════ */
function ModuleCompliance() {
  const STATUS_STYLE = {
    upcoming: { bg: "#E8F5F0", color: "#373461", label: "Upcoming" },
    due_soon: { bg: "#FFF4E0", color: "#C07A16", label: "Due Soon" },
    overdue:  { bg: "#FBEEE9", color: "#B3401F", label: "Overdue"  },
    completed:{ bg: "#E8F5F0", color: "#373461", label: "Done"     },
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Overdue Obligations"  value="1"  sub="Require immediate action" icon={AlertCircle}  color={C.red}    />
        <StatCard label="Due Within 30 Days"   value="2"  sub="Send reminders"           icon={Clock}        color={C.amber}  />
        <StatCard label="Upcoming (30-90 days)"value="2"  sub="Monitor these"            icon={Calendar}     color={C.green}  />
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
          <h3 className="font-semibold text-[#0A1F1C]">Compliance Obligations</h3>
          <button className="flex items-center gap-2 rounded-xl bg-[#373461] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#09573F] transition-colors">
            <Send size={12} /> Send Reminders
          </button>
        </div>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-[#0A1F1C]/6 bg-[#F7F9F8]">
              {["Client","Obligation","Due Date","Days","Status","Actions"].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/40">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0A1F1C]/5">
            {MOCK_OBLIGATIONS.map(obl => {
              const s = STATUS_STYLE[obl.status];
              return (
                <tr key={obl.id} className="hover:bg-[#F7F9F8] transition-colors">
                  <td className="px-4 py-3 font-semibold text-[#0A1F1C]">{obl.client}</td>
                  <td className="px-4 py-3 text-[#0A1F1C]/65">{obl.type}</td>
                  <td className="px-4 py-3 text-[#0A1F1C]/65 whitespace-nowrap">{obl.dueDate}</td>
                  <td className="px-4 py-3">
                    <span className="font-semibold" style={{ color: obl.daysLeft < 0 ? C.red : obl.daysLeft <= 14 ? C.amber : C.green }}>
                      {obl.daysLeft < 0 ? `${Math.abs(obl.daysLeft)} days overdue` : `${obl.daysLeft} days`}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: s.bg, color: s.color }}>
                      {s.label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button className="rounded-lg border border-[#0A1F1C]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#0A1F1C]/60 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                        <Send size={10} className="inline mr-1" />Remind
                      </button>
                      <button className="rounded-lg border border-[#0A1F1C]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#0A1F1C]/60 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                        <CheckCircle2 size={10} className="inline mr-1" />Mark done
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: ADVISORS
══════════════════════════════════════════════════════════ */
function ModuleAdvisors() {
  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <div />
        <button className="flex items-center gap-2 rounded-xl bg-[#373461] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#09573F] transition-colors">
          <UserPlus size={14} /> Add advisor
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MOCK_ADVISORS.map(adv => {
          const pct = Math.round((adv.cases / adv.max) * 100);
          const barColor = pct >= 90 ? C.red : pct >= 70 ? C.amber : C.green;
          return (
            <div key={adv.id} className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#373461]/12 font-serif font-bold text-[#373461]">
                    {adv.name.split(" ").map(w=>w[0]).join("").slice(0,2)}
                  </div>
                  <div>
                    <p className="font-semibold text-[#0A1F1C]">{adv.name}</p>
                    <p className="text-[11px] text-[#0A1F1C]/45">{adv.role}</p>
                  </div>
                </div>
                <button className="rounded-lg p-1.5 hover:bg-[#0A1F1C]/6 text-[#0A1F1C]/35"><MoreHorizontal size={14} /></button>
              </div>

              <div className="space-y-2 text-[12px]">
                <div className="flex items-center gap-1.5 text-[#0A1F1C]/55">
                  <Mail size={11} className="text-[#373461]" /> {adv.email}
                </div>
                <div className="flex items-center gap-3 text-[#0A1F1C]/55">
                  <span className="flex items-center gap-1"><MapPin size={11} className="text-[#373461]" />{adv.location}</span>
                  <span className="flex items-center gap-1"><Briefcase size={11} className="text-[#373461]" />{adv.dept}</span>
                </div>
              </div>

              <div className="mt-4 border-t border-[#0A1F1C]/6 pt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[11px] font-semibold text-[#0A1F1C]/50">Caseload</p>
                  <p className="text-[11px] font-bold" style={{ color: barColor }}>{adv.cases}/{adv.max}</p>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#0A1F1C]/8">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <button className="flex-1 rounded-xl border border-[#0A1F1C]/10 py-2 text-[11px] font-semibold text-[#0A1F1C]/60 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                  <Pencil size={10} className="inline mr-1" />Edit
                </button>
                <button className="flex-1 rounded-xl border border-[#0A1F1C]/10 py-2 text-[11px] font-semibold text-[#0A1F1C]/60 hover:border-[#B3401F]/25 hover:text-[#B3401F] transition-colors">
                  <Lock size={10} className="inline mr-1" />Suspend
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MODULE: SETTINGS
══════════════════════════════════════════════════════════ */
function ModuleSettings() {
  const [activeTab, setActiveTab] = useState("general");

  const TABS = [
    { id: "general",       label: "General"         },
    { id: "notifications", label: "Notifications"   },
    { id: "packages",      label: "Packages & Pricing"},
    { id: "integrations",  label: "Integrations"    },
    { id: "security",      label: "Security"        },
  ];

  return (
    <div className="flex gap-6">
      {/* Settings nav */}
      <div className="w-48 shrink-0">
        <nav className="space-y-1">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className="flex w-full items-center rounded-xl px-3.5 py-2.5 text-left text-[13px] font-semibold transition-all"
              style={{
                background: activeTab === t.id ? C.green + "12" : "transparent",
                color: activeTab === t.id ? C.green : C.muted,
                border: activeTab === t.id ? `1px solid ${C.green}25` : "1px solid transparent",
              }}>
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Settings content */}
      <div className="flex-1 space-y-5">
        {activeTab === "general" && (
          <>
            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 shadow-sm">
              <h3 className="font-semibold text-[#0A1F1C] mb-5">Company Information</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  { label: "Company Name",       value: "Formation Corporate Services Ltd" },
                  { label: "RC Number",          value: "RC 1234567" },
                  { label: "Primary Email",      value: "hello@formation.ng" },
                  { label: "Support Phone",      value: "0800 123 4567" },
                  { label: "Default Timezone",   value: "Africa/Lagos (WAT)" },
                  { label: "Business Hours",     value: "Mon–Fri, 08:00–18:00" },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/35 mb-1">{label}</label>
                    <input defaultValue={value}
                      className="w-full rounded-xl border border-[#0A1F1C]/10 bg-[#F7F9F8] px-3.5 py-2.5 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]/40 focus:bg-white transition-colors" />
                  </div>
                ))}
              </div>
              <button className="mt-5 rounded-xl bg-[#373461] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#09573F] transition-colors">
                Save changes
              </button>
            </div>

            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 shadow-sm">
              <h3 className="font-semibold text-[#0A1F1C] mb-5">SLA Thresholds (Hours)</h3>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  { label: "Business Name",  value: "48"  },
                  { label: "Private Ltd",    value: "168" },
                  { label: "NGO/Trustee",    value: "720" },
                  { label: "LLP",            value: "240" },
                  { label: "Trademark",      value: "72"  },
                  { label: "TIN/VAT",        value: "72"  },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0A1F1C]/35 mb-1">{label}</label>
                    <input type="number" defaultValue={value}
                      className="w-full rounded-xl border border-[#0A1F1C]/10 bg-[#F7F9F8] px-3.5 py-2.5 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]/40 transition-colors" />
                  </div>
                ))}
              </div>
              <button className="mt-5 rounded-xl bg-[#373461] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#09573F] transition-colors">
                Save thresholds
              </button>
            </div>
          </>
        )}

        {activeTab === "integrations" && (
          <div className="space-y-4">
            {[
              { name: "Paystack",          status: "connected", key: "sk_live_••••••••••••3f8a", color: "#00C3F7" },
              { name: "AWS SES",           status: "connected", key: "AKIA••••••••••••WXYZ",     color: "#FF9900" },
              { name: "AWS S3",            status: "connected", key: "formation-documents-prod",  color: "#FF9900" },
              { name: "WhatsApp Business", status: "connected", key: "Phone ID: 1234567890",     color: "#25D366" },
              { name: "Flutterwave",       status: "disconnected", key: "Not configured",        color: "#F5A623" },
            ].map(int => (
              <div key={int.name} className="flex items-center justify-between rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: int.color + "15" }}>
                    <Globe2 size={18} style={{ color: int.color }} />
                  </div>
                  <div>
                    <p className="font-semibold text-[#0A1F1C]">{int.name}</p>
                    <p className="text-[11px] text-[#0A1F1C]/45 font-mono">{int.key}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {int.status === "connected" ? (
                    <span className="flex items-center gap-1.5 rounded-full bg-[#E8F5F0] px-3 py-1 text-[11px] font-semibold text-[#373461]">
                      <CheckCircle2 size={10} /> Connected
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 rounded-full bg-[#F0F2F1] px-3 py-1 text-[11px] font-semibold text-[#0A1F1C]/40">
                      <XCircle size={10} /> Disconnected
                    </span>
                  )}
                  <button className="rounded-xl border border-[#0A1F1C]/10 px-3.5 py-2 text-[12px] font-semibold text-[#0A1F1C]/60 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                    {int.status === "connected" ? "Edit" : "Connect"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "security" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 shadow-sm">
              <h3 className="font-semibold text-[#0A1F1C] mb-4">Security Settings</h3>
              <div className="space-y-4">
                {[
                  { label: "Require MFA for all admins",        desc: "All advisor accounts must enrol in TOTP MFA",              on: true  },
                  { label: "Session timeout (30 minutes)",       desc: "Auto-logout after 30 minutes of inactivity",               on: true  },
                  { label: "IP allowlist for admin access",      desc: "Restrict admin panel to Formation office IP ranges",        on: false },
                  { label: "Failed login alerts",               desc: "Notify via Slack after 5 consecutive failed login attempts",on: true  },
                ].map(({ label, desc, on }) => (
                  <div key={label} className="flex items-center justify-between py-3 border-b border-[#0A1F1C]/5 last:border-0">
                    <div>
                      <p className="text-[13px] font-semibold text-[#0A1F1C]">{label}</p>
                      <p className="text-[11px] text-[#0A1F1C]/45 mt-0.5">{desc}</p>
                    </div>
                    <div className="flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors"
                      style={{ background: on ? C.green : "rgba(10,31,28,0.15)", justifyContent: on ? "flex-end" : "flex-start" }}>
                      <div className="mx-0.5 h-5 w-5 rounded-full bg-white shadow" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {(activeTab === "notifications" || activeTab === "packages") && (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[#0A1F1C]/12 bg-white text-[13px] text-[#0A1F1C]/35">
            {activeTab === "notifications" ? "Notification template editor" : "Package & pricing configuration"}
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   SIDEBAR NAV
══════════════════════════════════════════════════════════ */
const NAV_ITEMS = [
  { id: "dashboard",   label: "Dashboard",    icon: LayoutDashboard },
  { id: "engagements", label: "Engagements",  icon: FileText,       badge: 24 },
  { id: "clients",     label: "Clients",      icon: Users           },
  { id: "documents",   label: "Documents",    icon: FolderOpen,     badge: 7, badgeColor: C.amber },
  { id: "payments",    label: "Payments",     icon: CreditCard      },
  { id: "compliance",  label: "Compliance",   icon: Calendar,       badge: 1, badgeColor: C.red   },
  { id: "advisors",    label: "Advisors",     icon: UserCog         },
  { id: "settings",    label: "Settings",     icon: Settings        },
];

const MODULE_TITLES = {
  dashboard:   "Dashboard",
  engagements: "Engagements",
  clients:     "Clients",
  documents:   "Documents",
  payments:    "Payments",
  compliance:  "Compliance Calendar",
  advisors:    "Advisors",
  settings:    "Settings",
};

/* ══════════════════════════════════════════════════════════
   MAIN ADMIN LAYOUT
══════════════════════════════════════════════════════════ */
export default function AdminLayout() {
  const [activeModule, setActiveModule] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen]   = useState(true);
  const [notifications, setNotifications] = useState(3);

  function renderModule() {
    switch (activeModule) {
      case "dashboard":   return <ModuleDashboard />;
      case "engagements": return <ModuleEngagements />;
      case "clients":     return <ModuleClients />;
      case "documents":   return <ModuleDocuments />;
      case "payments":    return <ModulePayments />;
      case "compliance":  return <ModuleCompliance />;
      case "advisors":    return <ModuleAdvisors />;
      case "settings":    return <ModuleSettings />;
      default:            return <ModuleDashboard />;
    }
  }

  return (
    <div className="flex h-screen overflow-hidden font-sans antialiased bg-[#F0F2F1]">

      {/* ── SIDEBAR ── */}
      <aside
        className="flex flex-col shrink-0 transition-all duration-300"
        style={{
          width: sidebarOpen ? "240px" : "64px",
          background: C.sidebarBg,
        }}
      >
        {/* Logo */}
        <div className="flex h-16 items-center gap-3 border-b border-white/8 px-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#373461] font-serif text-sm font-bold text-white">F</span>
          {sidebarOpen && (
            <div className="min-w-0">
              <p className="font-serif text-[15px] font-semibold text-white truncate">Formation</p>
              <p className="text-[10px] text-white/35 font-semibold uppercase tracking-wider">Admin</p>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen(v => !v)}
            className={`ml-auto flex h-7 w-7 items-center justify-center rounded-lg text-white/35 hover:bg-white/8 hover:text-white transition-colors ${!sidebarOpen ? "mx-auto ml-0" : ""}`}
          >
            <Menu size={16} />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-3 space-y-0.5 px-2">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveModule(item.id)}
                title={!sidebarOpen ? item.label : undefined}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${isActive ? "bg-[#373461]" : "hover:bg-white/6"}`}
              >
                <Icon size={18} className={isActive ? "text-white shrink-0" : "shrink-0"} style={{ color: isActive ? "white" : "rgba(255,255,255,0.55)" }} />
                {sidebarOpen && (
                  <span className={`text-[13px] font-semibold flex-1 truncate ${isActive ? "text-white" : "text-white/65"}`}>
                    {item.label}
                  </span>
                )}
                {item.badge && sidebarOpen && (
                  <span className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                    style={{ background: item.badgeColor ?? C.green + "30", color: item.badgeColor ?? C.green }}>
                    {item.badge}
                  </span>
                )}
                {item.badge && !sidebarOpen && (
                  <span className="absolute right-1 top-1 h-4 w-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                    style={{ background: item.badgeColor ?? C.green, color: "white" }}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom: advisor profile */}
        <div className="border-t border-white/8 p-3">
          <div className={`flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/6 cursor-pointer transition-colors ${!sidebarOpen ? "justify-center" : ""}`}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#373461]/40 text-[11px] font-bold text-white">AO</div>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-white truncate">Adewale Okafor</p>
                <p className="text-[10px] text-white/35">Super Admin</p>
              </div>
            )}
            {sidebarOpen && <LogOut size={14} className="shrink-0 text-white/30 hover:text-white transition-colors" />}
          </div>
        </div>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="flex flex-1 flex-col overflow-hidden">

        {/* Top bar */}
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-[#0A1F1C]/8 bg-white px-6 shadow-sm">
          <div>
            <h1 className="font-serif text-[17px] font-semibold text-[#0A1F1C]">
              {MODULE_TITLES[activeModule]}
            </h1>
            <p className="text-[11px] text-[#0A1F1C]/40">
              {new Date().toLocaleDateString("en-NG", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </p>
          </div>

          <div className="relative flex-1 max-w-sm ml-4 hidden sm:block">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30" />
            <input placeholder="Search across Formation…"
              className="w-full rounded-xl border border-[#0A1F1C]/10 bg-[#F7F9F8] py-2 pl-9 pr-4 text-[13px] outline-none focus:border-[#373461]/40 focus:bg-white transition-colors" />
          </div>

          <div className="ml-auto flex items-center gap-3">
            <button className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/55 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
              <Bell size={16} />
              {notifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#B3401F] text-[9px] font-bold text-white">
                  {notifications}
                </span>
              )}
            </button>
            <button className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/55 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
              <RefreshCw size={16} />
            </button>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#373461]/12 text-[11px] font-bold text-[#373461] cursor-pointer">
              AO
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl">
            {renderModule()}
          </div>
        </main>
      </div>
    </div>
  );
}
