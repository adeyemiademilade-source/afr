import { Link } from "@inertiajs/react";
import {route} from "ziggy-js";
import { dashboard } from "@/routes";
//import { clients } from "@/routes/admin/clients";
import {
  LayoutDashboard, FileText, Users, FolderOpen, CreditCard,
  Calendar, UserCog, Settings, Bell, Search, LogOut, Menu,
  AlertTriangle, CheckCircle2, Clock, TrendingUp, TrendingDown,
  AlertCircle, RefreshCw, Plus, Download, ChevronRight,
  ArrowUpRight, Activity, Inbox, Send, UserPlus, MoreHorizontal,
  Zap, Shield, Building2, Receipt, MapPin, Mail, Phone,
  ChevronDown, XCircle, Circle, BarChart2, Target, Layers,
  ShieldCheck,
  Palette,
  Megaphone,
  PackageIcon,
  LayoutGrid,
  FolderGit2,
  BookOpen,
  User,
  Pin,
  PlusCircle,
  Users2Icon,
  Globe,
} from "lucide-react";


const COLORS = {
    sidebarBg: "#1b1935",
    green:     "#373461",
    gold:      "#D4A954",
    navy:      "#1A3A5C",
    red:       "#B3401F",
    purple:    "#7B2D8B",
    amber:     "#C07A16",
    teal:      "#2D6A4F",
    muted:     "rgba(10,31,28,0.50)",
    border:    "rgba(10,31,28,0.09)",
}


export const Data = {
    ADMIN_SIDE_NAV_ITEMS: {
        Users: [
            {
                title: 'Users',
                href: '/admin/users',
                icon: User,
            },
            {
                title: 'Clients',
                href: '/admin/clients',
                icon: Users,
            },
            {
                title: 'Vendors',
                href: '/admin/vendors',
                icon: Users2Icon,
            },
            {
                title: 'Advisors',
                href: '/admin/advisors',
                icon: UserCog,
            },
            {
                title: 'Roles & Permissions',
                href: '/admin/roles',
                icon: ShieldCheck,
            },
        ],
        Clients: [
            {
                title: 'Users',
                href: '/admin/users',
                icon: User,
            },
            {
                title: 'Clients',
                href: '/admin/clients',
                icon: Users,
            },
            {
                title: 'Vendors',
                href: '/admin/vendors',
                icon: Users2Icon,
            },
            {
                title: 'Advisors',
                href: '/admin/advisors',
                icon: UserCog,
            },
            {
                title: 'Roles & Permissions',
                href: '/admin/roles',
                icon: ShieldCheck,
            },
        ],
        Vendors: [
            {
                title: 'Users',
                href: '/admin/users',
                icon: User,
            },
            {
                title: 'Clients',
                href: '/admin/clients',
                icon: Users,
            },
            {
                title: 'Vendors',
                href: '/admin/vendors',
                icon: Users2Icon,
            },
            {
                title: 'Advisors',
                href: '/admin/advisors',
                icon: UserCog,
            },
            {
                title: 'Roles & Permissions',
                href: '/admin/roles',
                icon: ShieldCheck,
            },
        ],
        Advisors: [
            {
                title: 'Users',
                href: '/admin/users',
                icon: User,
            },
            {
                title: 'Clients',
                href: '/admin/clients',
                icon: Users,
            },
            {
                title: 'Vendors',
                href: '/admin/vendors',
                icon: Users2Icon,
            },
            {
                title: 'Advisors',
                href: '/admin/advisors',
                icon: UserCog,
            },
            {
                title: 'Roles & Permissions',
                href: '/admin/roles',
                icon: ShieldCheck,
            },
        ],
        Roles: [
            {
                title: 'Users',
                href: '/admin/users',
                icon: User,
            },
            {
                title: 'Clients',
                href: '/admin/clients',
                icon: Users,
            },
            {
                title: 'Vendors',
                href: '/admin/vendors',
                icon: Users2Icon,
            },
            {
                title: 'Advisors',
                href: '/admin/advisors',
                icon: UserCog,
            },
            {
                title: 'Roles & Permissions',
                href: '/admin/roles',
                icon: ShieldCheck,
            },
        ],
        'Virtual-address': [
            {
                title: 'Virtual Address Orders',
                href: '/admin/virtual-address',
                icon: MapPin,
            },
            {
                title: 'Locations',
                href: '/admin/locations',
                icon: MapPin,
            },            
        ],
        Locations: [
            {
                title: 'Virtual Address Orders',
                href: '/admin/virtual-address',
                icon: MapPin,
            },
            {
                title: 'Locations',
                href: '/admin/locations',
                icon: Pin,
            },            
        ],
        Packages: [
            {
                title: 'Packages',
                href: '/admin/packages',
                icon: PackageIcon,
            },
            {
                title: 'Services',
                href: '/admin/services',
                icon: Layers,
            },            
        ],
        Services: [
            {
                title: 'Packages',
                href: '/admin/packages',
                icon: PackageIcon,
            },
            {
                title: 'Services',
                href: '/admin/services',
                icon: Layers,
            },            
            {
                title: 'Service Types',
                href: '/admin/service-types',
                icon: PlusCircle,
            },            
        ],
        'Service-types': [            
            {
                title: 'Services',
                href: '/admin/services',
                icon: Layers,
            },            
            {
                title: 'Service Types',
                href: '/admin/service-types',
                icon: PlusCircle,
            },            
        ],
    },
    NAV_ITEMS: [
        {
            title: 'Dashboard',
            href: "/admin/dashboard",
            icon: LayoutGrid,
        },        
        {
            title: 'Engagements',
            href: "/admin/engagements",
            icon: Building2,
        },
        {
            title: 'Compliance',
            href: "/admin/compliance-obligations",
            icon: ShieldCheck,
        },
        {
            title: 'Documents',
            href: "/admin/documents",
            icon: FileText,
        },
        {
            title: 'Branding',
            href: "/admin/branding-orders",
            icon: Palette,
        },
        {
            title: 'Virtual Address',
            href: "/admin/virtual-address",
            icon: MapPin,
        },
        {
            title: 'Digital Marketing',
            href: "/admin/digital-marketing",
            icon: Megaphone,
        },        
        {
            title: 'Packages',
            href: "/admin/packages",
            icon: PackageIcon,
        },
        {
            title: 'Payments',
            href: "/admin/payments",
            icon: CreditCard,
        },
        {
            title: 'Users',
            href: "/admin/users",
            icon: User,
        }
    ], 
    NAV_FOOTER_ITEMS: [
        {
            title: 'Homepage',
            href: '/',
            icon: Globe,
        },        
        {
            title: 'Documentation',
            href: '#',
            icon: BookOpen,
        },
    ],
    SAMPLE_CARDS: [
        { label: "Clients",             icon: Users,       route: "admin.clients.index" },
        { label: "Engagements",         icon: Building2,   route: "admin.engagements.index" },
        { label: "Documents",           icon: FileText,    route: "admin.documents.index" },
        { label: "Payments",            icon: CreditCard,  route: "admin.payments.index" },
        { label: "Compliance",          icon: ShieldCheck, route: "admin.compliance-obligations.index" },
        { label: "Branding Orders",     icon: Palette,     route: "admin.branding-orders.index" },
        { label: "Virtual Address",     icon: MapPin,      route: "admin.virtual-address.index" },
        { label: "Digital Marketing",   icon: Megaphone,   route: "admin.digital-marketing.index" },
        { label: "Packages",            icon: PackageIcon, route: "admin.packages.index" },
        { label: "Advisors",            icon: UserCog,     route: "admin.advisors.index" },
    ],
    C: {
        sidebarBg: "#1b1935",
        green:     "#373461",
        gold:      "#D4A954",
        navy:      "#1A3A5C",
        red:       "#B3401F",
        purple:    "#7B2D8B",
        amber:     "#C07A16",
        teal:      "#2D6A4F",
        muted:     "rgba(10,31,28,0.50)",
        border:    "rgba(10,31,28,0.09)",
    },
    KPI_CARDS: [
        { label: "Active Engagements",   value: "24",    sub: "Across 5 advisors",     icon: FileText,    color: COLORS.green,  trend: +12, trendLabel: "vs last month"    },
        { label: "Revenue This Month",   value: "₦2.4M", sub: "vs ₦1.9M last month",  icon: CreditCard,  color: COLORS.navy,   trend: +26, trendLabel: "month-on-month"   },
        { label: "New Clients",          value: "18",    sub: "This month",            icon: Users,       color: COLORS.purple, trend: +8,  trendLabel: "vs last month"    },
        { label: "Pending Documents",    value: "7",     sub: "Awaiting verification", icon: FolderOpen,  color: COLORS.amber,  trend: -3,  trendLabel: "from last week"   },
        { label: "SLA Compliance",       value: "96%",   sub: "1 breach this month",   icon: Shield,      color: COLORS.teal,   trend: +2,  trendLabel: "improvement"      },
        { label: "Avg. Completion Time", value: "5.2d",  sub: "Private Ltd (7d SLA)",  icon: Clock,       color: COLORS.navy,   trend: -8,  trendLabel: "faster"           },
    ],
    REVENUE_DATA: [
        { month: "Jan", value: 980  },
        { month: "Feb", value: 1120 },
        { month: "Mar", value: 1340 },
        { month: "Apr", value: 1180 },
        { month: "May", value: 1650 },
        { month: "Jun", value: 2400 },
    ],
    PIPELINE_STATUSES: [
        { label: "Pending Payment",    count: 3,  color: COLORS.amber,  status: "pending_payment"     },
        { label: "Docs Requested",     count: 5,  color: COLORS.navy,   status: "documents_requested"  },
        { label: "Docs Received",      count: 4,  color: COLORS.navy,   status: "documents_received"   },
        { label: "CAC Submitted",      count: 6,  color: COLORS.purple, status: "cac_submitted"        },
        { label: "CAC Processing",     count: 4,  color: COLORS.purple, status: "cac_processing"       },
        { label: "CAC Approved",       count: 2,  color: COLORS.green,  status: "cac_approved"         },
    ],
    RECENT_ENGAGEMENTS: [
        { id: "ENG-001", client: "Adaeze Okonkwo",   initials: "AO", type: "Private Ltd",  status: "cac_processing",     sla: "on_track", advisor: "Chidinma N.", amount: "₦65,000", date: "12 Jun", docs: "4/4" },
        { id: "ENG-002", client: "Babatunde Lawal",  initials: "BL", type: "Business Name",status: "documents_requested", sla: "at_risk",  advisor: "Tochukwu E.", amount: "₦15,000", date: "10 Jun", docs: "0/2" },
        { id: "ENG-003", client: "Fatima Aliyu",     initials: "FA", type: "NGO/Trustee",  status: "payment_received",   sla: "on_track", advisor: "Chidinma N.", amount: "₦90,000", date: "9 Jun",  docs: "0/6" },
        { id: "ENG-004", client: "Emeka Igwe",       initials: "EI", type: "Private Ltd",  status: "cac_approved",       sla: "on_track", advisor: "Aisha M.",    amount: "₦65,000", date: "5 Jun",  docs: "4/4" },
        { id: "ENG-005", client: "Ngozi Kalu",       initials: "NK", type: "Trademark",    status: "cac_submitted",      sla: "breached", advisor: "Tochukwu E.", amount: "₦55,000", date: "1 Jun",  docs: "3/3" },
        { id: "ENG-006", client: "Olumide Adeyemi",  initials: "OA", type: "LLP",          status: "documents_received", sla: "on_track", advisor: "Aisha M.",    amount: "₦85,000", date: "8 Jun",  docs: "5/5" },
    ],
    ADVISORS: [
        { name: "Chidinma Nwosu",  initials: "CN", dept: "Corporate Services", cases: 12, max: 20, location: "Lagos"  },
        { name: "Tochukwu Eze",   initials: "TE", dept: "Corporate Services", cases: 9,  max: 20, location: "Lagos"  },
        { name: "Aisha Musa",     initials: "AM", dept: "Corporate Services", cases: 14, max: 15, location: "Abuja"  },
        { name: "Fatima Aliyu",   initials: "FA", dept: "Advisory",           cases: 5,  max: 12, location: "Abuja"  },
        { name: "Ngozi Kalu",     initials: "NK", dept: "Operations",         cases: 3,  max: 20, location: "Lagos"  },
    ],
    SLA_ALERTS: [
        { id: "ENG-002", client: "Babatunde Lawal", type: "Business Name", sla: "at_risk",  hours: "4h remaining"  },
        { id: "ENG-005", client: "Ngozi Kalu",      type: "Trademark",     sla: "breached", hours: "2d overdue"    },
    ],
    DOC_QUEUE: [
        { client: "Babatunde Lawal", docType: "National ID",  engagement: "ENG-002", wait: "2h" },
        { client: "Fatima Aliyu",    docType: "Utility Bill", engagement: "ENG-003", wait: "4h" },
        { client: "Fatima Aliyu",    docType: "National ID",  engagement: "ENG-003", wait: "4h" },
    ],
    ACTIVITY: [
        { time: "14:32", actor: "Chidinma N.", action: "Updated",    target: "ENG-001",          detail: "status → CAC Processing",  color: COLORS.purple },
        { time: "13:15", actor: "System",      action: "Payment",    target: "ENG-003",          detail: "₦90,000 received via Paystack", color: COLORS.green },
        { time: "12:04", actor: "Aisha M.",    action: "Verified",   target: "ENG-006 docs",     detail: "5 documents approved",     color: COLORS.navy  },
        { time: "11:47", actor: "Tochukwu E.",action: "Requested",  target: "ENG-002",          detail: "documents from client",    color: COLORS.amber },
        { time: "10:30", actor: "System",      action: "SLA alert",  target: "ENG-005",          detail: "Trademark 2d overdue",     color: COLORS.red   },
        { time: "09:15", actor: "Chidinma N.", action: "Submitted",  target: "ENG-001 to CAC",   detail: "Reference: CAC/PL/2025", color: COLORS.teal  },
        { time: "08:45", actor: "System",      action: "Reminder",   target: "Babatunde Lawal",  detail: "Doc upload reminder sent", color: COLORS.navy  },
    ],
    COMPLIANCE_SNAPSHOT: [
        { client: "Emeka Igwe",      type: "Annual Returns",   due: "15 Jul", daysLeft: 32, status: "upcoming" },
        { client: "Ngozi Kalu",      type: "VAT Return",       due: "21 Jun", daysLeft: 8,  status: "due_soon" },
        { client: "Adaeze Okonkwo",  type: "PAYE Remittance",  due: "10 Jun", daysLeft: -3, status: "overdue"  },
    ],
    QUICK_ACTIONS: [
        { icon: Plus,         label: "New engagement",     color: COLORS.green  },
        { icon: UserPlus,     label: "Add client",         color: COLORS.navy   },
        { icon: Send,         label: "Send reminders",     color: COLORS.amber  },
        { icon: Download,     label: "Export report",      color: COLORS.purple },
        { icon: Calendar,     label: "View compliance",    color: COLORS.teal   },
        { icon: BarChart2,    label: "Revenue report",     color: COLORS.navy   },
    ],
    STATUS_META: {
        pending_payment:     { label: "Pending Payment",  bg: "#FFF4E0", color: COLORS.amber  },
        payment_received:    { label: "Payment Received", bg: "#E8F5F0", color: COLORS.green  },
        documents_requested: { label: "Docs Requested",   bg: "#EEF3FA", color: COLORS.navy   },
        documents_received:  { label: "Docs Received",    bg: "#EEF3FA", color: COLORS.navy   },
        cac_submitted:       { label: "CAC Submitted",    bg: "#F3ECF9", color: COLORS.purple },
        cac_processing:      { label: "CAC Processing",   bg: "#F3ECF9", color: COLORS.purple },
        cac_approved:        { label: "CAC Approved",     bg: "#E8F5F0", color: COLORS.green  },
        cac_rejected:        { label: "CAC Rejected",     bg: "#FBEEE9", color: COLORS.red    },
        completed:           { label: "Completed",        bg: "#E8F5F0", color: COLORS.green  },
    },
    SLA_META: {
        on_track: { label: "On Track", color: COLORS.green  },
        at_risk:  { label: "At Risk",  color: COLORS.amber  },
        breached: { label: "Breached", color: COLORS.red    },
    },
    SUMMARY_PILLS: [
        { label: "Overdue", count: 1, color: COLORS.red, bg: "#FBEEE9" },
        { label: "Due <7d", count: 1, color: COLORS.amber, bg: "#FFF4E0" },
        { label: "Due 7-30d", count: 1, color: COLORS.navy, bg: "#EEF3FA" },
        { label: "Upcoming", count: 1, color: COLORS.green, bg: "#E8F5F0" },
    ],
    

};