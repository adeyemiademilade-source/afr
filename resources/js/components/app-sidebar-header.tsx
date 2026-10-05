import { usePage } from '@inertiajs/react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { GlobalSearch } from '@/components/global-search';
import { SidebarMenuButton, SidebarTrigger, useSidebar } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { ChevronsUpDown, Settings } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './ui/dropdown-menu';
import { NotificationBell } from './notification-bell';
import { ClientCartButton } from './client/cart-button';
import { UserInfo } from './user-info';
import { UserMenuContent } from './user-menu-content';
import { useIsMobile } from '@/hooks/use-mobile';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { auth } = usePage().props;
    const { state } = useSidebar();
    const isMobile = useIsMobile();

    if (!auth.user) {
        return null;
    }
    
    return (        
        <header className="flex h-16 items-center gap-2 border-b border-sidebar-border/50 px-3 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 sm:px-6 md:px-4">
            <div className="flex h-16 w-full min-w-0 items-center justify-between gap-2">
                <SidebarTrigger className="-ml-1 shrink-0" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
                <GlobalSearch />
                <div className="ml-auto flex shrink-0 items-center justify-end gap-1.5 sm:gap-2.5">
                    {/* Cart (clients only), notification and Settings buttons */}
                    {auth.user.role === 'client' && <ClientCartButton />}
                    <NotificationBell />
                    <button className="hidden h-9 w-9 items-center justify-center rounded-xl sm:flex border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/50 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                        <Settings size={16} />
                    </button>
                    

                    <div className="hover:bg-transparent">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <SidebarMenuButton
                                    size="lg"
                                    className="group w-auto text-sidebar-accent-foreground data-[state=open]:bg-gray-100"
                                    data-test="sidebar-menu-button"
                                >
                                    <UserInfo user={auth.user} showName={false} />
                                    <ChevronsUpDown size={13} className="text-[#0A1F1C]/30 group-hover:text-[#0A1F1C]/60 transition-colors" />
                                </SidebarMenuButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg border-none bg-white"
                                align="end"
                                side={'bottom'}
                            >
                                <UserMenuContent user={auth.user} />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>


                </div>
            </div>
        </header>
    );
}