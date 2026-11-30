// Components
import { Form, Head } from '@inertiajs/react';
import AuthPageShell from '@/components/auth-page-shell';
import { LoaderCircle } from 'lucide-react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login } from '@/routes';
import { email } from '@/routes/password';

type Props = {
    status?: string;
    /** Admin-editable copy (Admin > Website Pages), merged with defaults server-side. */
    page: { title: string };
    sections: {
        header: { title: string; description: string };
        form: {
            email_label: string;
            email_placeholder: string;
            submit_label: string;
            back_prompt: string;
            back_link_label: string;
        };
    };
};

export default function ForgotPassword({ status, page, sections }: Props) {
    const { header, form } = sections;

    return (
        <AuthPageShell title={header.title} description={header.description}>
            <Head title={page.title} />

            {status && (
                <div className="mb-4 text-center text-sm font-medium text-green-600">
                    {status}
                </div>
            )}

            <div className="space-y-6">
                <Form {...email.form()}>
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="email">{form.email_label}</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    autoComplete="off"
                                    autoFocus
                                    placeholder={form.email_placeholder}
                                />

                                <InputError message={errors.email} />
                            </div>

                            <div className="my-6 flex items-center justify-start">
                                <Button
                                    className="w-full"
                                    disabled={processing}
                                    data-test="email-password-reset-link-button"
                                >
                                    {processing && (
                                        <LoaderCircle className="h-4 w-4 animate-spin" />
                                    )}
                                    <span>{form.submit_label}</span>
                                </Button>
                            </div>
                        </>
                    )}
                </Form>

                <div className="space-x-1 text-center text-sm text-muted-foreground">
                    <span>{form.back_prompt}</span>
                    <TextLink href={login()}>{form.back_link_label}</TextLink>
                </div>
            </div>
        </AuthPageShell>
    );
}
