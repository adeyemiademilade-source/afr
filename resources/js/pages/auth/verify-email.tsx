import { Head, Link } from '@inertiajs/react';
import axios from 'axios';
import { Mail } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import { send } from '@/routes/verification';
import Logo from '../../../assets/img/logo.jpg';

/**
 * /email/verify — shown to a signed-in user whose email isn't verified yet.
 *
 * Works like the verify-email modal on the register page, as a full page:
 *   - checks /email/verification-status every few seconds and moves on by
 *     itself once the link has been clicked (even on another device);
 *   - "I've verified — continue" checks right now;
 *   - "Resend" sends a fresh link, with a short cool-down so it can't be
 *     hammered (the server rate-limits it too);
 *   - shows which address the link went to, and a way to log out.
 *
 * Plain axios calls, not Inertia visits: a visit to the resend route
 * redirects back and reloads the page, and polling through Inertia would
 * bounce an unverified user straight back to this page.
 */

type Props = {
    status?: string;
    /** The signed-in user's address — which inbox to look in. */
    email?: string | null;
    /** Where to go once verification is detected (their role's dashboard). */
    redirectUrl?: string;
    /** Admin-editable copy (Admin > Website Pages), merged with defaults server-side. */
    page: { title: string };
    sections: {
        header: { title: string; description: string };
        form: {
            sent_to_label?: string;
            waiting_label?: string;
            continue_label?: string;
            not_verified_message?: string;
            link_sent_message: string;
            resend_label: string;
            resend_wait_label?: string;
            resend_error?: string;
            check_error?: string;
            spam_tip?: string;
            logout_label: string;
        };
    };
};

const POLL_INTERVAL_MS = 5000;
const RESEND_COOLDOWN_S = 60;
const STATUS_URL = '/email/verification-status';

async function checkVerified(): Promise<boolean> {
    const { data } = await axios.get(STATUS_URL);
    return Boolean(data.verified);
}

export default function VerifyEmail({ status, email, redirectUrl = '/', page, sections }: Props) {
    const { header, form } = sections;

    const [resending, setResending] = useState(false);
    const [checking, setChecking] = useState(false);
    const [resent, setResent] = useState(status === 'verification-link-sent');
    const [error, setError] = useState<string | null>(null);
    const [cooldown, setCooldown] = useState(0);
    const [verified, setVerified] = useState(false);
    const redirecting = useRef(false);

    const goOn = useCallback(() => {
        if (redirecting.current) return;
        redirecting.current = true;
        setVerified(true);
        window.location.href = redirectUrl;
    }, [redirectUrl]);

    // Wait for the link to be clicked — here or on another device.
    useEffect(() => {
        const timer = setInterval(async () => {
            try {
                if (await checkVerified()) goOn();
            } catch {
                // Try again on the next tick.
            }
        }, POLL_INTERVAL_MS);

        return () => clearInterval(timer);
    }, [goOn]);

    // Cool-down between resends.
    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    const resend = async () => {
        setResending(true);
        setError(null);
        setResent(false);

        try {
            await axios.post(send.url(), {}, { headers: { Accept: 'application/json' } });
            setResent(true);
            setCooldown(RESEND_COOLDOWN_S);
        } catch (e) {
            const tooMany = axios.isAxiosError(e) && e.response?.status === 429;
            setError(
                tooMany
                    ? 'Too many requests — please wait a minute before trying again.'
                    : (form.resend_error ?? "Couldn't resend the email — please try again in a moment."),
            );
        } finally {
            setResending(false);
        }
    };

    const checkNow = async () => {
        setChecking(true);
        setError(null);

        try {
            if (await checkVerified()) {
                goOn();
            } else {
                setResent(false);
                setError(form.not_verified_message ?? 'Still not verified — check your inbox, or resend the link below.');
            }
        } catch {
            setError(form.check_error ?? "Couldn't check your status — please try again in a moment.");
        } finally {
            setChecking(false);
        }
    };

    return (
        <div className="flex min-h-svh w-full items-center justify-center bg-[#fafaff] px-4 py-10 sm:px-8">
            <Head title={page.title} />

            <div className="w-full max-w-md">
                <Link href="/" className="mx-auto mb-6 block w-fit focus:outline-none">
                    <img src={Logo} alt="DASFORMATION Logo" className="w-14 rounded-md shadow-sm" />
                </Link>

                <div className="rounded-2xl bg-white p-6 text-center shadow-[0_4px_24px_rgba(55,52,97,0.10)] sm:p-8">
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#373461]/10 text-[#373461]">
                        <Mail className="h-7 w-7" strokeWidth={1.75} />
                    </div>

                    <h1 className="font-[Syne] text-2xl font-bold text-[#34325d] sm:text-[1.7rem]">{header.title}</h1>
                    <p className="mt-2 text-sm leading-relaxed text-[#5C5C52]">{header.description}</p>

                    {email && (
                        <div className="mt-5 rounded-xl bg-[#fafaff] px-4 py-3">
                            <div className="text-[11.5px] uppercase tracking-wide text-[#5C5C52]/70">
                                {form.sent_to_label ?? 'We sent a verification link to'}
                            </div>
                            <div className="mt-0.5 break-all text-[15px] font-semibold text-[#34325d]">{email}</div>
                        </div>
                    )}

                    {/* Live status */}
                    <div className="mt-5 flex items-center justify-center gap-2 text-[12.5px] text-[#5C5C52]" aria-live="polite">
                        {verified ? (
                            <span className="font-medium text-green-600">Email verified — taking you in…</span>
                        ) : (
                            <>
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#373461]/50" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#373461]" />
                                </span>
                                {form.waiting_label ?? 'Waiting for you to click the link…'}
                            </>
                        )}
                    </div>

                    {resent && !error && (
                        <div className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-700" role="status">
                            {form.link_sent_message}
                        </div>
                    )}
                    {error && (
                        <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600" role="alert">
                            {error}
                        </div>
                    )}

                    <div className="mt-6 flex flex-col gap-3">
                        <Button
                            onClick={checkNow}
                            disabled={checking || verified}
                            className="h-11 w-full bg-[#373461] text-[15px] hover:bg-[#2a2850]"
                        >
                            {checking && <Spinner />}
                            <span>{form.continue_label ?? "I've verified — continue"}</span>
                        </Button>

                        <Button onClick={resend} disabled={resending || cooldown > 0 || verified} variant="outline" className="h-11 w-full text-[15px]">
                            {resending && <Spinner />}
                            <span>
                                {cooldown > 0
                                    ? `${form.resend_wait_label ?? 'Resend available in'} ${cooldown}s`
                                    : form.resend_label}
                            </span>
                        </Button>
                    </div>

                    <p className="mt-5 text-xs text-[#5C5C52]/80">{form.spam_tip ?? "Can't find it? Look in your spam or promotions folder."}</p>
                </div>

                <TextLink href={logout()} className="mx-auto mt-5 block w-fit text-sm">
                    {form.logout_label}
                </TextLink>
            </div>
        </div>
    );
}
