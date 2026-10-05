import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { ClientSidebar } from '@/components/ui/client-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { NavigationOverlay } from '@/components/navigation-overlay';
import { ProfileCompletionBanner } from '@/components/profile-completion-banner';
import type { AppLayoutProps } from '@/types';

// routes/client.php's `client` role is intentionally outside the
// module-permission system entirely (see Module.php / admin.php) — it
// gets its own fixed nav (ClientSidebar) rather than the module-filtered
// AppSidebar every other role uses.
interface AppSidebarLayoutPageProps {
    auth: { user: { role: string } | null };
    flash?: { status?: string | null; error?: string | null };
}

// Mounted on every page (see app.tsx's `layout` resolver — this is inside
// AppLayout, which wraps admin/*, client/*, and settings/* alike), so a
// flash banner placed here is the one spot that reaches all of them
// without each page/layout wiring it up itself. Backs
// bootstrap/app.php's Inertia HttpException renderer (abort/abort_if
// guards like JobAssignmentController::store()'s vendor-verification
// check) as well as any controller's own back()->with('status'/'error').
function FlashBanner() {
    const { props } = usePage<AppSidebarLayoutPageProps>();
    const [dismissed, setDismissed] = useState<string | null>(null);

    const message = props.flash?.error ?? props.flash?.status ?? null;
    const isError = Boolean(props.flash?.error);

    // Compared against the dismissed message itself (not a boolean), so a
    // *new* flash on a later request always shows again even if the user
    // dismissed an earlier, differently-worded one.
    if (!message || message === dismissed) {
        return null;
    }

    return (
        <div
            role={isError ? 'alert' : 'status'}
            className={
                isError
                    ? 'mx-6 mt-4 flex items-start justify-between gap-3 rounded-xl bg-red-50 px-4 py-2.5 text-[13px] font-medium text-red-700'
                    : 'mx-6 mt-4 flex items-start justify-between gap-3 rounded-xl bg-[#373461]/10 px-4 py-2.5 text-[13px] font-medium text-[#373461]'
            }
        >
            <span>{message}</span>
            <button
                type="button"
                onClick={() => setDismissed(message)}
                className="shrink-0 opacity-60 hover:opacity-100"
                aria-label="Dismiss"
            >
                ×
            </button>
        </div>
    );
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
                    <FlashBanner />
                    <ProfileCompletionBanner />
                    <div className="relative flex flex-1 flex-col overflow-hidden">
                        <NavigationOverlay />
                        {children}
                    </div>
                </div>
                
            </AppContent>
        </AppShell>
    );
}