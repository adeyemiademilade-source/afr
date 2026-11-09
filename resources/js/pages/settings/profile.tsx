import { Transition } from '@headlessui/react';
import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useInitials } from '@/hooks/use-initials';
import type { ProfileCompletion } from '@/types';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';

const AVATAR_URL = '/settings/profile/avatar';

// Progress for the whole profile — the same numbers the portal banner uses.
function CompletionCard({ completion }: { completion: ProfileCompletion }) {
    const done = completion.percent >= 100;

    return (
        <div className="rounded-xl border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-3 text-sm font-medium">
                <span>{done ? 'Your profile is complete' : 'Profile completion'}</span>
                <span>{completion.percent}%</span>
            </div>
            <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={completion.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Profile completion"
            >
                <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${completion.percent}%` }}
                />
            </div>
            {!done && (
                <p className="mt-2 text-xs text-muted-foreground">
                    Still to add:{' '}
                    {completion.missing.map((m) => m.label).join(', ')}
                </p>
            )}
        </div>
    );
}

// Uploads straight away (its own request) rather than waiting for the
// details form's Save button.
function AvatarUploader() {
    const { auth } = usePage().props;
    const getInitials = useInitials();
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const upload = (file: File | undefined) => {
        if (!file) return;

        setError(null);
        router.post(
            AVATAR_URL,
            { avatar: file },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => {
                    setBusy(false);
                    if (input.current) input.current.value = '';
                },
                onError: (errors) =>
                    setError(Object.values(errors)[0] ?? "Couldn't upload that photo."),
            },
        );
    };

    const remove = () =>
        router.delete(AVATAR_URL, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
        });

    return (
        <div className="flex items-center gap-4">
            <Avatar className="h-20 w-20 overflow-hidden rounded-full">
                <AvatarImage src={auth.user.avatar ?? undefined} alt={auth.user.name} />
                <AvatarFallback className="rounded-full bg-neutral-200 text-xl text-black dark:bg-neutral-700 dark:text-white">
                    {getInitials(auth.user.name)}
                </AvatarFallback>
            </Avatar>

            <div className="space-y-2">
                <input
                    ref={input}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => upload(e.target.files?.[0])}
                />
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => input.current?.click()}
                    >
                        {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Camera className="h-4 w-4" aria-hidden="true" />
                        )}
                        {auth.user.avatar ? 'Change photo' : 'Upload photo'}
                    </Button>
                    {auth.user.avatar && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={remove}
                        >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Remove
                        </Button>
                    )}
                </div>
                <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 2 MB.</p>
                {error && <p className="text-sm text-red-600">{error}</p>}
            </div>
        </div>
    );
}

function Field({
    label,
    name,
    error,
    className = '',
    ...props
}: {
    label: string;
    name: string;
    error?: string;
    className?: string;
} & React.ComponentProps<typeof Input>) {
    return (
        <div className={`grid gap-2 ${className}`}>
            <Label htmlFor={name}>{label}</Label>
            <Input id={name} name={name} className="block w-full" {...props} />
            <InputError message={error} />
        </div>
    );
}

export default function Profile({
    mustVerifyEmail,
    status,
}: {
    mustVerifyEmail: boolean;
    status?: string;
}) {
    const { auth, profileCompletion } = usePage<{
        profileCompletion?: ProfileCompletion | null;
    }>().props;
    const [emailChanged, setEmailChanged] = useState(false);
    const user = auth.user;

    return (
        <>
            <Head title="Profile settings" />

            <h1 className="sr-only">Profile settings</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Profile information"
                    description="Keep your details up to date — a complete profile helps us serve you faster"
                />

                {profileCompletion && <CompletionCard completion={profileCompletion} />}

                <AvatarUploader />

                <Form
                    {...ProfileController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    className="space-y-6"
                >
                    {({ processing, recentlySuccessful, errors }) => (
                        <>
                            <div className="grid gap-5 sm:grid-cols-2">
                                <Field
                                    label="Full name"
                                    name="name"
                                    defaultValue={user.name}
                                    required
                                    autoComplete="name"
                                    placeholder="Full name"
                                    error={errors.name}
                                />
                                <Field
                                    label="Username"
                                    name="username"
                                    defaultValue={user.username ?? ''}
                                    autoComplete="username"
                                    placeholder="e.g. ada_obi"
                                    error={errors.username}
                                />
                                <Field
                                    label="Email address"
                                    name="email"
                                    type="email"
                                    defaultValue={user.email}
                                    required
                                    autoComplete="email"
                                    placeholder="Email address"
                                    error={errors.email}
                                    onChange={(e) =>
                                        setEmailChanged(
                                            e.target.value.trim().toLowerCase() !==
                                                String(user.email).toLowerCase(),
                                        )
                                    }
                                />
                                {emailChanged && !user.google_linked && (
                                    <Field
                                        label="Current password"
                                        name="current_password"
                                        type="password"
                                        autoComplete="current-password"
                                        placeholder="Required to change your email"
                                        className="sm:col-span-2"
                                        error={errors.current_password}
                                    />
                                )}
                                <Field
                                    label="Phone number"
                                    name="phone"
                                    type="tel"
                                    defaultValue={user.phone ?? ''}
                                    autoComplete="tel"
                                    placeholder="+234 801 234 5678"
                                    error={errors.phone}
                                />
                                <Field
                                    label="Date of birth"
                                    name="date_of_birth"
                                    type="date"
                                    defaultValue={user.date_of_birth ?? ''}
                                    autoComplete="bday"
                                    error={errors.date_of_birth}
                                />
                                <Field
                                    label="Nationality"
                                    name="nationality"
                                    defaultValue={user.nationality ?? ''}
                                    placeholder="e.g. Nigerian"
                                    error={errors.nationality}
                                />
                                <Field
                                    label="Occupation"
                                    name="occupation"
                                    defaultValue={user.occupation ?? ''}
                                    placeholder="e.g. Business owner"
                                    className="sm:col-span-2"
                                    error={errors.occupation}
                                />
                                <Field
                                    label="Address"
                                    name="address"
                                    defaultValue={user.address ?? ''}
                                    autoComplete="street-address"
                                    placeholder="Street address"
                                    className="sm:col-span-2"
                                    error={errors.address}
                                />
                                <Field
                                    label="City"
                                    name="city"
                                    defaultValue={user.city ?? ''}
                                    autoComplete="address-level2"
                                    placeholder="City"
                                    error={errors.city}
                                />
                                <Field
                                    label="State"
                                    name="state"
                                    defaultValue={user.state ?? ''}
                                    autoComplete="address-level1"
                                    placeholder="State"
                                    error={errors.state}
                                />
                            </div>

                            {mustVerifyEmail &&
                                user.email_verified_at === null && (
                                    <div>
                                        <p className="-mt-4 text-sm text-muted-foreground">
                                            Your email address is unverified.{' '}
                                            <Link
                                                href={send()}
                                                as="button"
                                                className="text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                                            >
                                                Click here to resend the
                                                verification email.
                                            </Link>
                                        </p>

                                        {status ===
                                            'verification-link-sent' && (
                                            <div className="mt-2 text-sm font-medium text-green-600">
                                                A new verification link has been
                                                sent to your email address.
                                            </div>
                                        )}
                                    </div>
                                )}

                            <div className="flex items-center gap-4">
                                <Button
                                    disabled={processing}
                                    data-test="update-profile-button"
                                >
                                    Save
                                </Button>

                                <Transition
                                    show={recentlySuccessful}
                                    enter="transition ease-in-out"
                                    enterFrom="opacity-0"
                                    leave="transition ease-in-out"
                                    leaveTo="opacity-0"
                                >
                                    <p className="text-sm text-neutral-600">
                                        Saved
                                    </p>
                                </Transition>
                            </div>
                        </>
                    )}
                </Form>
            </div>

            <DeleteUser />
        </>
    );
}

Profile.layout = {
    breadcrumbs: [
        {
            title: 'Profile settings',
            href: edit(),
        },
    ],
};
