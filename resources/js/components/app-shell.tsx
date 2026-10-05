import type { ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import type { AppVariant } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    // Always collapsed on load — the sidebar now only ever widens on
    // hover (see ui/sidebar.tsx's Sidebar component), so there's no
    // "pinned open" state worth restoring from the sidebar_state cookie
    // any more. defaultOpen is intentionally hardcoded rather than
    // reading usePage().props.sidebarOpen.
    return <SidebarProvider defaultOpen={false}>{children}</SidebarProvider>;
}
