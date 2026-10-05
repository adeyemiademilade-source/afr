// Components
import { Form, Head } from '@inertiajs/react';
import AuthPageShell from '@/components/auth-page-shell';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import { send } from '@/routes/verification';

type Props = {
    status?: string;
    /** Admin-editable copy (Admin > Website Pages), merged with defaults server-side. */
    page: { title: string };
    sections: {
        header: { title: string; description: string };
        form: {
            link_sent_message: string;
            resend_label: string;
            logout_label: string;
        };
    };
};

export default function VerifyEmail({ status, page, sections }: Props) {
    const { header, form } = sections;

    return (
        <AuthPageShell title={header.title} description={header.description}>
            <Head title={page.title} />

            {status === 'verification-link-sent' && (
                <div className="mb-4 text-center text-sm font-medium text-green-600">
                    {form.link_sent_message}
                </div>
            )}

            <Form {...send.form()} className="space-y-6 text-center">
                {({ processing }) => (
                    <>
                        <Button disabled={processing} variant="secondary">
                            {processing && <Spinner />}
                            {form.resend_label}
                        </Button>

                        <TextLink
                            href={logout()}
                            className="mx-auto block text-sm"
                        >
                            {form.logout_label}
                        </TextLink>
                    </>
                )}
            </Form>
        </AuthPageShell>
    );
}
