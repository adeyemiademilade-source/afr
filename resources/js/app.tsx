import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';
import AdminLayout from './layouts/admin/layout';
import ClientLayout from './layouts/client/layout';
import { configureEcho } from '@laravel/echo-react';
import CartRibbon from '@/components/cart-ribbon';
import AppErrorBoundary from '@/components/app-error-boundary';
import '@/lib/cart'; // session-cart store: hydrates from the shared `cart` prop — see lib/cart.js
import '@/lib/currency'; // display-currency store: hydrates from the shared `currency` prop — see lib/currency.ts

configureEcho({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY,
    wsHost: import.meta.env.VITE_REVERB_HOST,
    wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'http') === 'https',
    enabledTransports: ['ws', 'wss'],
});

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';
const pageName: string[] = ['welcome', 'about', 'admin-layout', 'contacts', 'business-registration', 'packages', 'team', 'privacy-policy', 'terms-of-service', 'cookie-policy', 'refund-policy', 'careers', 'press', 'services', 'service-detail', 'package-detail', 'cart', 'quote-invoice', 'faqs', 'knowledge-base', 'blog', 'document-templates','resources','admin-mock','vendor-register'];
//console.log('pageName', pageName);

// One stable wrapper component per (layout, section) — see the comment on
// `layout:` below for why these must not be recreated on each visit.
const sectionLayouts = new Map<string, (props: any) => JSX.Element>();

function sectionLayout(kind: 'admin' | 'client', Layout: any, section: string) {
    const key = `${kind}:${section}`;
    let component = sectionLayouts.get(key);
    if (!component) {
        component = (props: any) => <Layout page={section} {...props} />;
        sectionLayouts.set(key, component);
    }
    return component;
}

// Fixed bottom "cart ribbon" (components/cart-ribbon.tsx), mounted as the
// OUTERMOST layout so it appears on every page that can add to the cart or
// hold one: the public marketing pages (which have no layout of their own)
// and the client portal. Admin and auth pages are left alone.
// The public variant adds a spacer under the page, as tall as the ribbon
// while it is showing (--cart-ribbon-h), so the footer isn't hidden behind
// it; the portal's sidebar shell scrolls internally, so it needs none.
function PublicCartRibbonLayout({ children }: { children?: React.ReactNode }) {
    return (
        <>
            {children}
            <div aria-hidden style={{ height: 'var(--cart-ribbon-h, 0px)' }} />
            <CartRibbon />
        </>
    );
}

function PortalCartRibbonLayout({ children }: { children?: React.ReactNode }) {
    return (
        <>
            {children}
            <CartRibbon />
        </>
    );
}

function layoutFor(name: string) {
    const base = baseLayoutFor(name);
    if (name.startsWith('admin/') || name.startsWith('auth/')) return base;
    if (base === null) return [PublicCartRibbonLayout];
    return [PortalCartRibbonLayout, ...(Array.isArray(base) ? base : [base])];
}

function baseLayoutFor(name: string) {
    switch (true) {
        case pageName.includes(name):
            return null;
        case name === 'auth/confirm-password':
            // Only reached from Settings > Security (password.confirm
            // middleware), so it lives inside the settings shell.
            return [AppLayout, SettingsLayout];
        case name.startsWith('auth/'):
            return AuthLayout;
        case name.startsWith('settings/'):
            return [AppLayout, SettingsLayout];
        case name.startsWith('admin/'): {
            const section = name.split('/')[1]?.charAt(0).toUpperCase() + name.split('/')[1]?.slice(1);
            if (!section) return [AppLayout, AdminLayout];
            return [AppLayout, sectionLayout('admin', AdminLayout, section)];
        }
        case name.startsWith('client/'): {
            const section = name.split('/')[1]?.charAt(0).toUpperCase() + name.split('/')[1]?.slice(1);
            if (!section) return [AppLayout, ClientLayout];
            return [AppLayout, sectionLayout('client', ClientLayout, section)];
        }
        default:
            return AppLayout;
    }
}
createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    resolve: (name) =>
        resolvePageComponent(
            `./pages/${name}.tsx`,
            import.meta.glob('./pages/**/*.tsx'),
        ) as Promise<any>,
    // The layout is resolved on EVERY visit, including a same-page visit
    // like Browse Services' search (router.get to the same route). If this
    // returned a freshly created wrapper component each time, React would
    // see a new component type, unmount the whole layout + page and mount
    // them again — which is what made inputs on those pages lose their
    // text and focus after every keystroke. layoutFor() hands back the SAME
    // component for the same page name, so the tree stays mounted.
    layout: (name) => layoutFor(name),
    strictMode: true,
    withApp(app) {
        return (
            <AppErrorBoundary>
                <TooltipProvider delayDuration={0}>{app}</TooltipProvider>
            </AppErrorBoundary>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();