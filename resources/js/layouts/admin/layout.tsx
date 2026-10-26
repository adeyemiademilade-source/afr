import { usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { SecondaryNav } from '@/components/secondary-nav';
import type { NavItem } from '@/types';
import { Data } from '@/constants/mock-data';
import { filterNavItemsByAccess } from '@/constants/nav-data';
import AdminChatWidget from '@/components/admin/admin-chat-widget';
import { useAdvisorHeartbeat } from '@/hooks/use-advisor-heartbeat';


export default function AdminLayout({ children, page }: PropsWithChildren<{ page?: string }>) {
    const { auth, advisorClients, accessibleModules } = usePage().props as any;
    const role = auth?.user?.role;
    // Advisors count as "online" for the website chat only while this pings, so it
    // has to run on every admin page they can be on, not just the guest-chat ones.
    useAdvisorHeartbeat(role === 'agent');
    // Drop aside entries the current role can't open (e.g. Vendor Messages is
    // admin/staff only, so advisors don't see it). Items with no access flag
    // are always kept, so every other section is unchanged.
    const sidebarNavItems: NavItem[] = filterNavItemsByAccess(
        Data?.ADMIN_SIDE_NAV_ITEMS[page as keyof typeof Data.ADMIN_SIDE_NAV_ITEMS] || [],
        {
            accessibleModules: accessibleModules ?? [],
            isAdmin: role === 'admin',
            isAgent: role === 'agent',
            isVendor: role === 'vendor',
            isStaff: role === 'staff',
        },
    );
    
    const pageName: string[] = ['Users', 'Clients', 'Packages','Services','Service-types','Vendors','Advisors','Roles','Domain-name-searches','Hosting-services','Chat','Guest-chat','Vendor-chat','Pages','Articles','Newsletter-subscribers','Business-enquiries','Service-orders','Branding-orders','Virtual-address','Digital-marketing','Quote-requests','Accounting'];
    const hasAside = pageName.includes(page as string);
    // The mobile strip is a sticky bar flush with the bottom of the scroll
    // area, so only drop the bottom padding when one is really rendered
    // (it renders nothing for sections with no side-nav items — those keep
    // normal padding).
    const hasStrip = hasAside && sidebarNavItems.length > 0;
    //console.log(page);
    return (
        <div className={`admin-lists overflow-y-auto px-4 pt-4 lg:py-6 ${hasStrip ? 'pb-0 lg:pb-6' : 'pb-6'}`}>
            <div className="flex flex-col lg:flex-row lg:space-x-12">
                
                {hasAside && (
                    <SecondaryNav
                        items={sidebarNavItems}
                        label={page ? page.charAt(0).toUpperCase() + page.slice(1) : 'Section'}
                        className="order-last lg:order-first"
                    />
                )}

                <div className={hasAside ? 'min-w-0 flex-1 lg:max-w-[98%]' : 'w-full max-w-6xl mx-auto'}>
                    <section className="max-w-full space-y-12 overflow-y-auto">
                        {children}
                    </section>
                </div>
            </div>

            {advisorClients && (
                <AdminChatWidget clients={advisorClients} selfId={auth?.user?.id} />
            )}
        </div>
    );
}