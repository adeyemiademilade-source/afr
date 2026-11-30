import { Form, Head } from '@inertiajs/react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/password/confirm';
import { edit as editSecurity } from '@/routes/security';

type Props = {
    /** Admin-editable copy (Admin > Website Pages), merged with defaults server-side. */
    page: { title: string };
    sections: {
        header: { title: string; description: string };
        form: {
            password_label: string;
            password_placeholder: string;
            submit_label: string;
        };
    };
};

export default function ConfirmPassword({ page, sections }: Props) {
    const { header, form } = sections;

    return (
        <>
            <Head title={page.title} />

            <h1 className="sr-only">{header.title}</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title={header.title}
                    description={header.description}
                />

                <Form {...store.form()} resetOnSuccess={['password']}>
                    {({ processing, errors }) => (
                        <div className="space-y-6">
                            <div className="grid gap-2">
                                <Label htmlFor="password">{form.password_label}</Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    placeholder={form.password_placeholder}
                                    autoComplete="current-password"
                                    autoFocus
                                />

                                <InputError message={errors.password} />
                            </div>

                            <div className="flex items-center">
                                <Button
                                    className="w-full"
                                    disabled={processing}
                                    data-test="confirm-password-button"
                                >
                                    {processing && <Spinner />}
                                    <span>{form.submit_label}</span>
                                </Button>
                            </div>
                        </div>
                    )}
                </Form>
            </div>
        </>
    );
}

// Rendered inside the settings shell (see the layout resolver in app.tsx),
// like the Profile / Security / Appearance pages — this screen is only
// reached from Settings > Security via the `password.confirm` middleware.
ConfirmPassword.layout = {
    breadcrumbs: [
        {
            title: 'Security settings',
            href: editSecurity(),
        },
    ],
};