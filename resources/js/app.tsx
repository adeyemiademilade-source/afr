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
const pageName: string[] = ['welcome', 'about', 'admin-layout', 'contacts', 'business-registration', 'packages', 'team', 'privacy-policy', 'terms-of-service', 'services', 'faqs', 'blog', 'document-templates','resources','admin-mock'];
//console.log('pageName', pageName);
createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    resolve: (name) =>
        resolvePageComponent(
            `./pages/${name}.tsx`,
            import.meta.glob('./pages/**/*.tsx'),
        ) as Promise<any>,
    layout: (name) => {  
        switch (true) {
            case pageName.includes(name):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            case name.startsWith('admin/'):  
                const str = name.split('/')[1].charAt(0).toUpperCase() + name.split('/')[1].slice(1);
                if(!str) return [AppLayout, AdminLayout];           
                return [AppLayout, (props: any) => <AdminLayout page={str} {...props} />];
            case name.startsWith('client/'):  
                const str_ = name.split('/')[1].charAt(0).toUpperCase() + name.split('/')[1].slice(1);
                if(!str_) return [AppLayout, ClientLayout];           
                return [AppLayout, (props: any) => <ClientLayout page={str_} {...props} />];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return <TooltipProvider delayDuration={0}>{app}</TooltipProvider>;
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();