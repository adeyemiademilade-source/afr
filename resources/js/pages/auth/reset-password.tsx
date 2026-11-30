import { Form, Head } from '@inertiajs/react';
import AuthPageShell from '@/components/auth-page-shell';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
    /** Admin-editable copy (Admin > Website Pages), merged with defaults server-side. */
    page: { title: string };
    sections: {
        header: { title: string; description: string };
        form: {
            email_label: string;
            password_label: string;
            password_placeholder: string;
            password_confirmation_label: string;
            password_confirmation_placeholder: string;
            submit_label: string;
        };
    };
};

export default function ResetPassword({ token, email, page, sections }: Props) {
    const { header, form } = sections;

    return (
        <AuthPageShell title={header.title} description={header.description}>
            <Head title={page.title} />

            <Form
                {...update.form()}
                transform={(data) => ({ ...data, token, email })}
                resetOnSuccess={['password', 'password_confirmation']}
            >
                {({ processing, errors }) => (
                    <div className="grid gap-6">
                        <div className="grid gap-2">
                            <Label htmlFor="email">{form.email_label}</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={email}
                                className="mt-1 block w-full"
                                readOnly
                            />
                            <InputError
                                message={errors.email}
                                className="mt-2"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password">{form.password_label}</Label>
                            <PasswordInput
                                id="password"
                                name="password"
                                autoComplete="new-password"
                                className="mt-1 block w-full"
                                autoFocus
                                placeholder={form.password_placeholder}
                            />
                            <InputError message={errors.password} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password_confirmation">
                                {form.password_confirmation_label}
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                autoComplete="new-password"
                                className="mt-1 block w-full"
                                placeholder={form.password_confirmation_placeholder}
                            />
                            <InputError
                                message={errors.password_confirmation}
                                className="mt-2"
                            />
                        </div>

                        <Button
                            type="submit"
                            className="mt-4 w-full"
                            disabled={processing}
                            data-test="reset-password-button"
                        >
                            {processing && <Spinner />}
                            <span>{form.submit_label}</span>
                        </Button>
                    </div>
                )}
            </Form>
        </AuthPageShell>
    );
}
