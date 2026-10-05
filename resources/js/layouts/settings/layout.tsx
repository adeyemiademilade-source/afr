import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { SecondaryNav } from '@/components/secondary-nav';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profile',
        href: edit(),
        icon: null,
    },
    {
        title: 'Security',
        href: editSecurity(),
        icon: null,
    },
    {
        title: 'Appearance',
        href: editAppearance(),
        icon: null,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    return (
        // The shell around every page is overflow-hidden, so the settings
        // pages scroll themselves (profile, security, appearance and the
        // confirm-password step all render in here).
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-0 lg:py-6">
            <Heading
                title="Settings"
                description="Manage your profile and account settings"
            />

            <div className="flex flex-col lg:flex-row lg:space-x-12">
                {/* Desktop: the original left-hand list. */}
                <SecondaryNav
                    items={sidebarNavItems}
                    label="Settings"
                    className="hidden lg:block"
                />

                <div className="min-w-0 flex-1 pb-10 md:max-w-3xl">
                    <section className="max-w-2xl space-y-12">
                        {children}
                    </section>
                </div>
            </div>

            {/* Mobile: tab strip sticks to the bottom of the scroll area. */}
            <SecondaryNav
                items={sidebarNavItems}
                label="Settings"
                className="lg:hidden"
            />
        </div>
    );
}
