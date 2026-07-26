import { Link, usePage } from '@inertiajs/react';
import { BookOpen, FolderGit2, LayoutGrid } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Data, filterNavItemsByAccess } from "@/constants/nav-data";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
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
    const isAdmin = props.auth?.user?.role === 'admin';

    const mainNavItems: NavItem[] = filterNavItemsByAccess(Data.NAV_ITEMS, {
        accessibleModules,
        isAdmin,
    });

    const footerNavItems: NavItem[] = filterNavItemsByAccess(Data.NAV_FOOTER_ITEMS, {
        accessibleModules,
        isAdmin,
    });

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton className="hover:bg-transparent" size="lg" asChild>
                            <Link href={dashboard()} prefetch>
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