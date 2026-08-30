import { usePage } from '@inertiajs/react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarMenuButton, SidebarTrigger, useSidebar } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { ChevronsUpDown, Search, Settings } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './ui/dropdown-menu';
import { NotificationBell } from './notification-bell';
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
        <header className="flex h-16 items-center gap-2 border-b border-sidebar-border/50 px-6 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-4">
            <div className="flex h-16 justify-between w-full items-center gap-2 shrink-0 overflow-y-auto">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
                <div className="relative w-full flex-1 max-w-lg ml-4 hidden md:block">
                    <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30" />
                    <input placeholder="Search clients, engagements, IDs…"
                    className="w-full rounded-xl border border-[#0A1F1C]/10 bg-[#F7F9F8] py-2 pl-9 pr-4 text-[13px] outline-none focus:border-[#373461]/40 focus:bg-white transition-colors" />
                </div>
                <div className="ml-auto flex items-center justify-end gap-2.5 ">
                    {/* Notification and Settings buttons */}
                    <NotificationBell />
                    <button className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/50 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                        <Settings size={16} />
                    </button>
                    

                    <div className="hover:bg-transparent">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <SidebarMenuButton
                                    size="lg"
                                    className="group text-sidebar-accent-foreground data-[state=open]:bg-gray-100"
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