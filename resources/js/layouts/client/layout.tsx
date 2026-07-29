import type { PropsWithChildren } from 'react';
import { usePage } from '@inertiajs/react';
import Heading from '@/components/heading';
import ChatWidget from '@/components/chat-widget';

// Unlike AdminLayout, this doesn't need a secondary filtered nav:
// routes/client.php has no module: middleware to filter against (the
// client role sits outside that permission system entirely — see
// Module.php / admin.php), and client pages (business registration,
// virtual address, branding, digital marketing, services) aren't
// grouped under shared topics the way the admin Users/Packages
// sections are. Primary navigation comes from ClientSidebar, mounted
// in AppSidebarLayout for the client role.
export default function ClientLayout({ children, page }: PropsWithChildren<{ page?: string }>) {
    const { auth, client, advisor, chatMessages } = usePage().props as any;

    return (
        <div className="px-4 py-6 overflow-y-auto">
            <Heading
                title={page ? page.charAt(0).toUpperCase() + page.slice(1) : 'Portal'}
                description={`Manage your ${page ? page.toLowerCase() : 'portal'} details`}
            />

            <section className="max-w-full space-y-12 overflow-y-auto">
                {children}
            </section>

            {client && advisor && (
                <ChatWidget
                    client={client}
                    advisor={advisor}
                    initialMessages={chatMessages ?? []}
                    selfId={auth?.user?.id}
                />
            )}
        </div>
    );
}