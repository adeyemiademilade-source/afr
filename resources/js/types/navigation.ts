import type { InertiaLinkProps } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';

export type BreadcrumbItem = {
    title: string;
    href: NonNullable<InertiaLinkProps['href']>;
};

export type NavItem = {
    title: string;
    href: NonNullable<InertiaLinkProps['href']>;
    icon?: LucideIcon | null;
    isActive?: boolean;
    /** Module key this item maps to — matches the `module:<key>` route
     *  middleware in routes/admin.php. Item is only shown if this key is
     *  present in the `accessibleModules` prop shared by
     *  HandleInertiaRequests (or if the user is an admin). Omit for items
     *  that should always be visible. */
    module?: string;
    /** Item maps to a route gated by plain `role:admin` rather than a
     *  toggleable module — only ever shown to admins, regardless of what
     *  /admin/roles grants. */
    adminOnly?: boolean;
};