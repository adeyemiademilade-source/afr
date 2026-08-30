import { Link } from "@inertiajs/react";
import {route} from "ziggy-js";
import { dashboard } from "@/routes";
//import { clients } from "@/routes/admin/clients";
import {
  FileText, Users, CreditCard,
  UserCog, Building2, MapPin, Layers,
  ShieldCheck,
  Palette,
  Megaphone,
  PackageIcon,
  LayoutGrid,  
  BookOpen,
  User,
  Pin,
  PlusCircle,
  Users2Icon,
  Search,
  ClipboardList,
  MessageCircle,
  Headset,
  Globe,
} from "lucide-react";

// Shared "Users" section sub-nav. `module` matches the `module:<key>`
// route middleware in routes/admin.php — that's the single source of
// truth for who can reach a given resource. `adminOnly: true` is for
// routes that are gated with the plain `role:admin` middleware instead
// (i.e. not a toggleable module at all), so they never show up for
// staff/agent/vendor no matter what /admin/roles grants.
const USERS_SECTION_NAV = [
    {
        title: 'Users',
        href: '/admin/users',
        icon: User,
        module: 'users',
    },
    {
        title: 'Clients',
        href: '/admin/clients',
        icon: Users,
        module: 'clients',
    },
    {
        title: 'Vendors',
        href: '/admin/vendors',
        icon: Users2Icon,
        module: 'vendors',
    },
    {
        title: 'Advisors',
        href: '/admin/advisors',
        icon: UserCog,
        module: 'advisors',
    },
    {
        title: 'Roles & Permissions',
        href: '/admin/roles',
        icon: ShieldCheck,
        adminOnly: true,
    },
];

const VIRTUAL_ADDRESS_SECTION_NAV = [
    {
        title: 'Virtual Address Orders',
        href: '/admin/virtual-address',
        icon: MapPin,
        module: 'virtual-address',
    },
    {
        title: 'Locations',
        href: '/admin/locations',
        icon: Pin,
        module: 'locations',
    },
];

const PACKAGES_SECTION_NAV = [
    {
        title: 'Packages',
        href: '/admin/packages',
        icon: PackageIcon,
        module: 'packages',
    },
    {
        title: 'Services',
        href: '/admin/services',
        icon: Layers,
        module: 'services',
    },
    {
        title: 'Service Types',
        href: '/admin/service-types',
        icon: PlusCircle,
        module: 'service-types',
    },
];

// --- ADMIN NAV — deliberately untouched by the service-order
// unification. Branding/Virtual Address/Digital Marketing keep their
// own nav entries and admin.* routes by design (see the service-order
// unification design doc) — only their underlying data source changed
// (ServiceOrder filtered by ServiceType, not their own dropped tables).
// Nothing below this comment needed to change for that reason.
export const Data = {
    ADMIN_SIDE_NAV_ITEMS: {
        Users: USERS_SECTION_NAV,
        Clients: USERS_SECTION_NAV,
        Vendors: USERS_SECTION_NAV,
        Advisors: USERS_SECTION_NAV,
        Roles: USERS_SECTION_NAV,
        'Virtual-address': VIRTUAL_ADDRESS_SECTION_NAV,
        Locations: VIRTUAL_ADDRESS_SECTION_NAV,
        Packages: PACKAGES_SECTION_NAV,
        Services: PACKAGES_SECTION_NAV,
        'Service-types': PACKAGES_SECTION_NAV,
    },
    NAV_ITEMS: [
        {
            title: 'Dashboard',
            href: "/admin/dashboard",
            icon: LayoutGrid,
            adminOnly: true, // route is role:admin-only (see admin.php)
        },
        {
            title: 'Engagements',
            href: "/admin/engagements",
            icon: Building2,
            module: 'engagements',
        },
        {
            title: 'CAC Name Searches',
            href: "/admin/cac-name-searches",
            icon: Search,
            module: 'cac-name-searches',
        },
        {
            title: 'Domain Name Searches',
            href: "/admin/domain-name-searches",
            icon: Globe,
            module: 'domain-name-searches',
        },
        {
            title: 'Compliance',
            href: "/admin/compliance-obligations",
            icon: ShieldCheck,
            module: 'compliance-obligations',
        },
        {
            title: 'Documents',
            href: "/admin/documents",
            icon: FileText,
            module: 'documents',
        },
        {
            title: 'Branding',
            href: "/admin/branding-orders",
            icon: Palette,
            module: 'branding-orders',
        },
        {
            title: 'Virtual Address',
            href: "/admin/virtual-address",
            icon: MapPin,
            module: 'virtual-address',
        },
        {
            title: 'Digital Marketing',
            href: "/admin/digital-marketing",
            icon: Megaphone,
            module: 'digital-marketing',
        },
        {
            title: 'Packages',
            href: "/admin/packages",
            icon: PackageIcon,
            module: 'packages',
        },
        {
            title: 'Service Orders',
            href: "/admin/service-orders",
            icon: ClipboardList,
            module: 'service-orders',
        },
        {
            title: 'Payments',
            href: "/admin/payments",
            icon: CreditCard,
            module: 'payments',
        },
        {
            title: 'Users',
            href: "/admin/users",
            icon: User,
            module: 'users',
        },
        {
            title: 'Client Messages',
            href: "/admin/advisor-chat",
            icon: MessageCircle,
            agentOnly: true, // route is role:agent-only (see routes/admin.php)
        },
        {
            title: 'Website Visitor Chats',
            href: "/admin/guest-chat",
            icon: Headset,
            agentOnly: true, // route is role:agent-only (see routes/admin.php)
        },
    ], 
    NAV_FOOTER_ITEMS: [
        
        {
            title: 'Documentation',
            href: '#',
            icon: BookOpen,
        },
    ],
    // Service Orders card added — it existed in NAV_ITEMS already but
    // was missing here, which under-represented it given it's now the
    // umbrella log for every order type per the service-order
    // unification. Card order otherwise unchanged.
    SAMPLE_CARDS: [
        { label: "Clients",             icon: Users,       route: "admin.clients.index",              module: 'clients' },
        { label: "Engagements",         icon: Building2,   route: "admin.engagements.index",          module: 'engagements' },
        { label: "Service Orders",      icon: ClipboardList, route: "admin.service-orders.index",     module: 'service-orders' },
        { label: "Documents",           icon: FileText,    route: "admin.documents.index",            module: 'documents' },
        { label: "Payments",            icon: CreditCard,  route: "admin.payments.index",             module: 'payments' },
        { label: "Compliance",          icon: ShieldCheck, route: "admin.compliance-obligations.index", module: 'compliance-obligations' },
        { label: "Branding Orders",     icon: Palette,     route: "admin.branding-orders.index",      module: 'branding-orders' },
        { label: "Virtual Address",     icon: MapPin,      route: "admin.virtual-address.index",      module: 'virtual-address' },
        { label: "Digital Marketing",   icon: Megaphone,   route: "admin.digital-marketing.index",    module: 'digital-marketing' },
        { label: "Packages",            icon: PackageIcon, route: "admin.packages.index",              module: 'packages' },
        { label: "Advisors",            icon: UserCog,     route: "admin.advisors.index",              module: 'advisors' },
    ],
    // --- CLIENT PORTAL NAV — redressed for the service-order
    // unification (routes/client.php). Business Registration/Virtual
    // Address/Branding/Digital Marketing used to each be a distinct
    // nav destination; Virtual Address/Branding/Digital Marketing no
    // longer are — their routes now just Route::redirect() straight to
    // "My Orders" (portal.services.index), so linking to them from the
    // nav would mean three items that all land on the same page as one
    // click through a redirect. Removed, replaced with one "New Order"
    // entry pointing at the unified wizard (portal.orders.new), which
    // previously had no nav entry at all despite being the actual entry
    // point for every order type going forward. Business Registration
    // stays as its own item — Engagement/the CAC registration flow is
    // explicitly out of scope for the unification, still a first-class
    // flow of its own.
    PORTAL_NAV_ITEMS: [
        {
            title: 'Dashboard',
            href: '/portal',
            icon: LayoutGrid,
        },
        {
            title: 'Business Registration',
            href: '/portal/business-registration',
            icon: Building2,
        },
        {
            title: 'New Order',
            href: '/portal/orders/new',
            icon: PlusCircle,
        },
        {
            title: 'Services',
            href: '/portal/services',
            icon: PackageIcon,
        },
        {
            title: 'My Orders',
            href: '/portal/services/orders',
            icon: ClipboardList,
        },
        {
            title: 'Support Team',
            href: '/portal/advisor',
            icon: UserCog,
        },
    ],
    PORTAL_FOOTER_ITEMS: [
        {
            title: 'Documentation',
            href: '#',
            icon: BookOpen,
        },
        {
            title: 'Homepage',
            href: '/',
            icon: Globe,
        },
    ],
};

/**
 * Filter a nav item list down to what the current user is actually
 * allowed to see, using the `accessibleModules` prop shared from
 * HandleInertiaRequests (which mirrors the `module:` route middleware).
 *
 * - Items with no `module`, `adminOnly`, or `agentOnly` are always shown
 *   (e.g. a footer "Documentation" link).
 * - `adminOnly` items only show for admins — they map to routes gated by
 *   plain `role:admin`, not a toggleable module, so no roles-page setting
 *   can ever surface them for anyone else.
 * - `agentOnly` items only show for agents (advisors) — same idea, for
 *   routes gated by plain `role:agent` (e.g. the advisor chat inbox).
 * - `module` items show only if that key is in `accessibleModules`.
 */
export function filterNavItemsByAccess(items, { accessibleModules = [], isAdmin = false, isAgent = false } = {}) {
    return items.filter((item) => {
        if (item.adminOnly) {
            return isAdmin;
        }
        if (item.agentOnly) {
            return isAdmin || isAgent;
        }
        if (item.module) {
            return isAdmin || accessibleModules.includes(item.module);
        }
        return true;
    });
}

/**
 * Map a user's role to their actual landing dashboard, per the
 * per-role routes defined in routes/admin.php and routes/client.php:
 *
 *   admin  -> admin.dashboard        /admin
 *   staff  -> admin.staff.dashboard  /admin/staff
 *   agent  -> admin.advisor.dashboard /admin/agent
 *   vendor -> admin.vendor.dashboard /admin/vendor
 *   client -> portal.dashboard       /portal
 *
 * Used in place of the generic `dashboard()` Wayfinder route (the
 * plain auth+verified /dashboard page from routes/web.php) so the
 * sidebar logo and the "Dashboard" menu item send each role to the
 * module-driven dashboard built for them, instead of the generic one.
 * Falls back to the generic /dashboard for any unrecognized role.
 */
export function getDashboardHref(role) {
    switch (role) {
        case 'admin':
            return '/admin';
        case 'staff':
            return '/admin/staff';
        case 'agent':
            return '/admin/agent';
        case 'vendor':
            return '/admin/vendor';
        case 'client':
            return '/portal';
        default:
            return '/dashboard';
    }
}