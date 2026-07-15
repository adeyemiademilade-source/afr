import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import type { BreadcrumbItem } from '@/types';

export default function AppLayout({
    breadcrumbs = [],
    children,
    pageName
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
    pageName?: string;
}) {
    return (
        <AppLayoutTemplate breadcrumbs={breadcrumbs} pageName={pageName}>
            {children}
        </AppLayoutTemplate>
    );
}
