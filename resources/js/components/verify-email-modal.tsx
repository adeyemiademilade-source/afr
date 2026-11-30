import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import TextLink from '@/components/text-link';
import { logout } from '@/routes';
import { send } from '@/routes/verification';

type Props = {
    /**
     * Where to send the user once their email is confirmed verified.
     * Presence of this prop is what tells register.tsx to show the modal
     * at all — see InlineAwareRegisterResponse.
     */
    redirectUrl: string;
};

const POLL_INTERVAL_MS = 5000;
const STATUS_URL = '/email/verification-status';

async function checkVerified(): Promise<boolean> {
    const { data } = await axios.get(STATUS_URL);
    return Boolean(data.verified);
}

export function VerifyEmailModal({ redirectUrl }: Props) {
    const [resending, setResending] = useState(false);
    const [resent, setResent] = useState(false);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const pollRef = useRef<ReturnType<typeof setInterval>>();

    useEffect(() => {
        // Deliberately a plain axios poll against a dedicated JSON
        // endpoint (auth-only, not verified/guest-guarded) rather than
        // router.reload() — reload() issues a real Inertia visit to the
        // current URL (/register), which is guest-guarded and would
        // redirect an authenticated-but-unverified user away mid-poll,
        // straight into Fortify's standalone verify-email page.
        pollRef.current = setInterval(async () => {
            try {
                if (await checkVerified()) {
                    window.location.href = redirectUrl;
                }
            } catch {
                // Ignore — just try again next tick.
            }
        }, POLL_INTERVAL_MS);

        return () => clearInterval(pollRef.current);
    }, [redirectUrl]);

    const resend = async () => {
        setResending(true);
        setError(null);

        try {
            // Same reasoning as above: a plain axios call, not an Inertia
            // form submit — Fortify's resend action redirects back() on a
            // normal request, which would land on a GET /register and get
            // bounced by the 'guest' middleware. Asking for JSON sidesteps
            // that redirect entirely.
            await axios.post(send.url(), {}, { headers: { Accept: 'application/json' } });
            setResent(true);
        } catch {
            setError("Couldn't resend the email — please try again in a moment.");
        } finally {
            setResending(false);
        }
    };

    const checkNow = async () => {
        setChecking(true);
        setError(null);

        try {
            if (await checkVerified()) {
                window.location.href = redirectUrl;
            } else {
                setError('Still not verified — check your inbox, or resend the link below.');
            }
        } catch {
            setError("Couldn't check status — please try again in a moment.");
        } finally {
            setChecking(false);
        }
    };

    return (
        <Dialog open onOpenChange={() => {}}>
            <DialogContent
                className="sm:max-w-md"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                showCloseButton={false}
            >
                <DialogHeader>
                    <DialogTitle>Verify your email</DialogTitle>
                    <DialogDescription>
                        We've sent a verification link to your email address. Click it to activate your account —
                        this will update automatically once you do.
                    </DialogDescription>
                </DialogHeader>

                {resent && (
                    <div className="text-sm font-medium text-green-600">A new verification link has been sent.</div>
                )}

                {error && <div className="text-sm font-medium text-red-600">{error}</div>}

                <div className="flex flex-col gap-3 pt-2">
                    <Button onClick={checkNow} disabled={checking} className="w-full">
                        {checking && <Spinner />}
                        <span>I've verified — continue</span>
                    </Button>

                    <Button onClick={resend} disabled={resending} variant="secondary" className="w-full">
                        {resending && <Spinner />}
                        <span>Resend verification email</span>
                    </Button>

                    <TextLink href={logout()} className="mx-auto block text-sm">
                        Log out
                    </TextLink>
                </div>
            </DialogContent>
        </Dialog>
    );
}