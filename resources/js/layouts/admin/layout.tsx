import { Link, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';
import { Data } from '@/constants/mock-data';
import AdminChatWidget from '@/components/admin/admin-chat-widget';


export default function AdminLayout({ children, page }: PropsWithChildren<{ page?: string }>) {
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const sidebarNavItems: NavItem[] = Data?.ADMIN_SIDE_NAV_ITEMS[page as keyof typeof Data.ADMIN_SIDE_NAV_ITEMS] || [];
    const { auth, advisorClients } = usePage().props as any;
    
    const pageName: string[] = ['Users', 'Clients', 'Packages','Services','Service-types','Vendors','Advisors','Roles'];
    //console.log(page);
    return (
        <div className="px-4 py-6 overflow-y-auto">
            <Heading 
                title={page ? page.charAt(0).toUpperCase() + page.slice(1) : 'Admin'}
                description={`Manage your ${page ? page.toLowerCase() : 'admin'} data and settings`}
            />

            <div className="flex flex-col lg:flex-row lg:space-x-12 ">
                
                {pageName.includes(page as string) && (
                    <aside className="max-w-xl lg:w-48 max-h-60  sticky top-0 ">
                        <nav
                            className="flex flex-col space-y-1 space-x-0"
                            aria-label={`${page ? page.charAt(0).toUpperCase() + page.slice(1) : ''}`}
                        >
                            {sidebarNavItems.map((item, index) => (
                                <Button
                                    key={`${toUrl(item.href)}-${index}`}
                                    size="sm"
                                    variant="ghost"
                                    asChild
                                    className={cn('w-full justify-start', {
                                        'bg-muted': isCurrentOrParentUrl(item.href),
                                    })}
                                >
                                    <Link href={item.href}>
                                        {item.icon && (
                                            <item.icon className="h-4 w-4" />
                                        )}
                                        {item.title}
                                    </Link>
                                </Button>
                            ))}
                        </nav>
                    </aside>
                )}

                <Separator className="my-6 lg:hidden" />

                <div className="flex-1 md:max-w-[98%] ">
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