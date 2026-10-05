import { Link, usePage } from '@inertiajs/react';
import { BookOpen, FolderGit2, LayoutGrid } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Data, filterNavItemsByAccess, getDashboardHref } from "@/constants/nav-data";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/types';

// `accessibleModules` and `auth.user` are shared from every request by
// HandleInertiaRequests — accessibleModules already mirrors the
// `module:<key>` route middleware / Module::accessibleTo() logic, so
// there's a single source of truth for who can reach what.
interface SidebarPageProps {
    auth: { user: { role: string } | null };
    accessibleModules: string[];
}

export function AppSidebar() {
    const { props } = usePage<SidebarPageProps>();
    const accessibleModules = props.accessibleModules ?? [];
    const role = props.auth?.user?.role;
    const isAdmin = role === 'admin';
    const isAgent = role === 'agent';
    const isVendor = role === 'vendor';
    const isStaff = role === 'staff';

    const mainNavItems: NavItem[] = filterNavItemsByAccess(Data.NAV_ITEMS, {
        accessibleModules,
        isAdmin,
        isAgent,
        isVendor,
        isStaff,
    });

    const footerNavItems: NavItem[] = filterNavItemsByAccess(Data.NAV_FOOTER_ITEMS, {
        accessibleModules,
        isAdmin,
        isAgent,
        isVendor,
        isStaff,
    });

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton className="hover:bg-transparent" size="lg" asChild>
                            <Link href={getDashboardHref(role)} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}