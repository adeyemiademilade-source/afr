import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { ClientSidebar } from '@/components/ui/client-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import type { AppLayoutProps } from '@/types';

// routes/client.php's `client` role is intentionally outside the
// module-permission system entirely (see Module.php / admin.php) — it
// gets its own fixed nav (ClientSidebar) rather than the module-filtered
// AppSidebar every other role uses.
interface AppSidebarLayoutPageProps {
    auth: { user: { role: string } | null };
}

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const { props } = usePage<AppSidebarLayoutPageProps>();
    const isClient = props.auth?.user?.role === 'client';

    return (
        <AppShell variant="sidebar">
            {isClient ? <ClientSidebar /> : <AppSidebar />}
            <AppContent variant="sidebar" className="overflow-x-hidden">
                <div className="flex flex-1 flex-col overflow-hidden">
                    <AppSidebarHeader breadcrumbs={breadcrumbs} />
                    {children}
                </div>
                
            </AppContent>
        </AppShell>
    );
}