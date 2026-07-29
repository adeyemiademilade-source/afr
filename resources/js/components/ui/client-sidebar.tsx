import { Link } from '@inertiajs/react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Data } from '@/constants/nav-data';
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

// Unlike AppSidebar, this doesn't call filterNavItemsByAccess: the
// client role isn't part of the module-permission system at all —
// routes/client.php has no `module:` middleware anywhere, just the flat
// `role:client` group. So every item in PORTAL_NAV_ITEMS is safe to show
// to any authenticated client as-is.
const mainNavItems: NavItem[] = Data.PORTAL_NAV_ITEMS;

const footerNavItems: NavItem[] = Data.PORTAL_FOOTER_ITEMS;

export function ClientSidebar() {
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton className="hover:bg-transparent" size="lg" asChild>
                            <Link href="/portal" prefetch>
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