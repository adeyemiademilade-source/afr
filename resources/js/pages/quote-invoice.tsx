import CurrencyNote from '@/components/currency-note';
import { formatBase } from '@/lib/currency';
import { Head, router, useForm, usePage } from "@inertiajs/react";
import React, { useEffect, useState } from "react";
import axios from "axios";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Lock, ShieldCheck, XCircle } from "lucide-react";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";
import ScrollMeter from "@/components/ui/scroll-meter";
import GoogleLoginButton from "@/components/google-login-button";
import { route } from "@/lib/route";
import { formatNaira } from "@/lib/package-display";
import { send as sendVerification } from "@/routes/verification";

/**
 * The page behind the link in the invoice email (QuoteInvoiceController::
 * show()). Public — a sender with no account yet has to be able to read the
 * invoice before they sign in — and the flow it drives is:
 *
 *   read the invoice -> log in / create an account (inline, email pre-filled)
 *   -> verify the email if it is a new account -> Pay -> Paystack -> My Orders
 *
 * Same inline-auth mechanism as /cart (X-Inline-Auth + redirect_to), with
 * redirect_to pointing back at this invoice so the sender never loses it.
 * The server decides what the visitor may do (`viewer.state`); this page only
 * draws the matching panel. Paying is Client\QuoteInvoiceController::pay().
 */

type Line = { name: string; amount: number };

type Invoice = {
    reference: string;
    name: string;
    email: string;
    lines: Line[];
    total: number;
    notes: string | null;
    expires_at: string | null;
    issued_at: string | null;
    status: "sent" | "paid" | "cancelled" | "expired";
};

type ViewerState = "guest" | "not_client" | "unverified" | "wrong_account" | "ready";

function longDate(value: string | null): string {
    if (!value) return "";
    const d = new Date(`${value.slice(0, 10)}T00:00:00`);
    return d.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });
}

function FieldInput({ id, label, type = "text", value, onChange, error, rightSlot, autoComplete, readOnly = false }: any) {
    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/60">
                {label}
            </label>
            <div className="relative">
                <input
                    id={id}
                    type={type}
                    value={value}
                    onChange={onChange}
                    readOnly={readOnly}
                    autoComplete={autoComplete}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-[14px] outline-none transition-colors focus:border-[#373461] ${
                        readOnly ? "bg-[#0A1F1C]/[0.03] text-[#0A1F1C]/70" : ""
                    } ${error ? "border-[#B3401F]" : "border-[#0A1F1C]/15"}`}
                />
                {rightSlot}
            </div>
            {error && <p className="mt-1 text-[12px] font-medium text-[#B3401F]">{error}</p>}
        </div>
    );
}

function Notice({ tone, children }: { tone: "info" | "error" | "success"; children: React.ReactNode }) {
    const styles = {
        info: "border-[#34325d]/15 bg-[#34325d]/5 text-[#0A1F1C]",
        error: "border-[#B3401F]/25 bg-[#B3401F]/5 text-[#B3401F]",
        success: "border-emerald-600/25 bg-emerald-50 text-emerald-800",
    }[tone];

    return (
        <div role={tone === "error" ? "alert" : undefined} className={`rounded-2xl border px-4 py-3 text-[13px] leading-relaxed ${styles}`}>
            {children}
        </div>
    );
}

/** Log in / create an account without leaving the invoice. Signing up is locked to the invoice's email. */
function InlineAuth({ invoice, redirectTo, hasAccount }: { invoice: Invoice; redirectTo: string; hasAccount: boolean }) {
    const [step, setStep] = useState<"login" | "signup">(hasAccount ? "login" : "signup");
    const [showPassword, setShowPassword] = useState(false);

    const loginForm = useForm({ email: invoice.email, password: "", remember: false, redirect_to: redirectTo });
    const signupForm = useForm({
        name: invoice.name ?? "",
        email: invoice.email,
        password: "",
        password_confirmation: "",
        terms: false,
        redirect_to: redirectTo,
    });

    function submitLogin(e: React.FormEvent) {
        e.preventDefault();
        loginForm.post(route("login.store"), {
            preserveScroll: true,
            preserveState: true,
            headers: { "X-Inline-Auth": "true" },
            onFinish: () => loginForm.reset("password"),
        });
    }

    function submitSignup(e: React.FormEvent) {
        e.preventDefault();
        signupForm.post(route("register.store"), {
            preserveScroll: true,
            preserveState: true,
            headers: { "X-Inline-Auth": "true" },
        });
    }

    const eye = (
        <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
            aria-label={showPassword ? "Hide password" : "Show password"}
        >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
    );

    return (
        <div className="rounded-2xl border border-[#34325d]/15 bg-[#34325d]/5 p-4 sm:p-5">
            <p className="text-[14px] font-semibold text-[#0A1F1C]">
                {step === "login" ? "Log in to pay this invoice" : "Create your account to pay this invoice"}
            </p>
            <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">
                {step === "login"
                    ? "Use the account for the email address this invoice was sent to."
                    : "Your account will use the email address this invoice was sent to."}
            </p>

            <div className="mt-4">
                <GoogleLoginButton redirectTo={redirectTo} />
                <div className="my-3 flex items-center gap-3 text-[10.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/35">
                    <span className="h-px flex-1 bg-[#0A1F1C]/10" />
                    or use email
                    <span className="h-px flex-1 bg-[#0A1F1C]/10" />
                </div>
            </div>

            {step === "login" ? (
                <form onSubmit={submitLogin} className="space-y-3">
                    <FieldInput
                        id="inv-login-email"
                        label="Email address"
                        type="email"
                        autoComplete="email"
                        value={loginForm.data.email}
                        onChange={(e: any) => loginForm.setData("email", e.target.value)}
                        error={loginForm.errors.email}
                    />
                    <FieldInput
                        id="inv-login-password"
                        label="Password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={loginForm.data.password}
                        onChange={(e: any) => loginForm.setData("password", e.target.value)}
                        error={loginForm.errors.password}
                        rightSlot={eye}
                    />
                    <button
                        type="submit"
                        disabled={loginForm.processing}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-4 py-2.5 text-[13.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loginForm.processing ? <Loader2 size={14} className="animate-spin" /> : <Lock size={13} />}
                        <span>Log in</span>
                    </button>
                    <p className="text-center text-[12.5px] text-[#0A1F1C]/45">
                        <a href="/forgot-password" className="font-semibold text-[#373461]">
                            Forgot your password?
                        </a>
                    </p>
                    <p className="text-center text-[12.5px] text-[#0A1F1C]/45">
                        New here?{" "}
                        <button type="button" onClick={() => setStep("signup")} className="font-semibold text-[#373461]">
                            Create an account
                        </button>
                    </p>
                </form>
            ) : (
                <form onSubmit={submitSignup} className="space-y-3">
                    <FieldInput
                        id="inv-signup-name"
                        label="Full name"
                        autoComplete="name"
                        value={signupForm.data.name}
                        onChange={(e: any) => signupForm.setData("name", e.target.value)}
                        error={signupForm.errors.name}
                    />
                    <FieldInput
                        id="inv-signup-email"
                        label="Email address"
                        type="email"
                        autoComplete="email"
                        readOnly
                        value={signupForm.data.email}
                        onChange={() => {}}
                        error={signupForm.errors.email}
                    />
                    <FieldInput
                        id="inv-signup-password"
                        label="Password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={signupForm.data.password}
                        onChange={(e: any) => signupForm.setData("password", e.target.value)}
                        error={signupForm.errors.password}
                        rightSlot={eye}
                    />
                    <FieldInput
                        id="inv-signup-password-confirm"
                        label="Confirm password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={signupForm.data.password_confirmation}
                        onChange={(e: any) => signupForm.setData("password_confirmation", e.target.value)}
                        error={signupForm.errors.password_confirmation}
                    />
                    <label className="flex items-start gap-2 text-[12px] text-[#0A1F1C]/60">
                        <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={signupForm.data.terms}
                            onChange={(e) => signupForm.setData("terms", e.target.checked)}
                        />
                        I agree to the Terms of Service and Privacy Policy.
                    </label>
                    {signupForm.errors.terms && <p className="text-[12px] font-medium text-[#B3401F]">{signupForm.errors.terms}</p>}
                    <button
                        type="submit"
                        disabled={signupForm.processing}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-4 py-2.5 text-[13.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {signupForm.processing && <Loader2 size={14} className="animate-spin" />}
                        <span>Create account</span>
                    </button>
                    <p className="text-center text-[12.5px] text-[#0A1F1C]/45">
                        Already have an account?{" "}
                        <button type="button" onClick={() => setStep("login")} className="font-semibold text-[#373461]">
                            Log in
                        </button>
                    </p>
                </form>
            )}
        </div>
    );
}

/** Signed in, but the email isn't verified yet — paying sits behind the portal's 'verified' gate. Polls so the page moves on by itself. */
function EmailVerifyPanel({ email }: { email: string }) {
    const [resending, setResending] = useState(false);
    const [checking, setChecking] = useState(false);
    const [resent, setResent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function isVerified(): Promise<boolean> {
        const { data } = await axios.get("/email/verification-status");
        return Boolean(data.verified);
    }

    useEffect(() => {
        const timer = window.setInterval(async () => {
            try {
                if (await isVerified()) {
                    window.clearInterval(timer);
                    router.reload();
                }
            } catch {
                /* transient — the button below still works */
            }
        }, 5000);

        return () => window.clearInterval(timer);
    }, []);

    async function resend() {
        setResending(true);
        setError(null);
        try {
            await axios.post(sendVerification.url(), {}, { headers: { Accept: "application/json" } });
            setResent(true);
        } catch {
            setError("Couldn't resend the email — please try again in a moment.");
        } finally {
            setResending(false);
        }
    }

    async function checkNow() {
        setChecking(true);
        setError(null);
        try {
            if (await isVerified()) {
                router.reload();
            } else {
                setError("Still not verified — check your inbox, or resend the link below.");
            }
        } catch {
            setError("Couldn't check status — please try again in a moment.");
        } finally {
            setChecking(false);
        }
    }

    return (
        <div className="rounded-2xl border border-[#34325d]/15 bg-[#34325d]/5 p-4 sm:p-5">
            <p className="text-[14px] font-semibold text-[#0A1F1C]">Verify your email to pay</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#0A1F1C]/55">
                We sent a verification link to <span className="font-semibold">{email}</span>. Open it, then come back to this page — it will
                continue on its own.
            </p>
            {resent && <p className="mt-2 text-[12.5px] font-medium text-[#373461]">Verification email resent.</p>}
            {error && <p className="mt-2 text-[12.5px] font-medium text-[#B3401F]">{error}</p>}
            <div className="mt-3 flex flex-col gap-2">
                <button
                    type="button"
                    onClick={checkNow}
                    disabled={checking}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-4 py-2.5 text-[13.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {checking && <Loader2 size={14} className="animate-spin" />} <span>I've verified — continue</span>
                </button>
                <button
                    type="button"
                    onClick={resend}
                    disabled={resending}
                    className="flex w-full items-center justify-center gap-2 rounded-full border border-[#0A1F1C]/15 px-4 py-2.5 text-[13.5px] font-semibold text-[#0A1F1C] disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {resending && <Loader2 size={14} className="animate-spin" />} <span>Resend verification email</span>
                </button>
            </div>
        </div>
    );
}

export default function QuoteInvoicePage() {
    const { invoice, token, viewer, ordersUrl, bank, auth, errors, flash } = usePage().props as any as {
        invoice: Invoice;
        bank: { name: string; account_name: string; account_number: string } | null;
        token: string;
        viewer: { state: ViewerState; has_account: boolean };
        ordersUrl: string;
        auth: { user?: { email: string } | null };
        errors: Record<string, string>;
        flash?: { error?: string | null; status?: string | null };
    };

    const redirectTo = `/invoices/${token}`;
    const [paying, setPaying] = useState(false);
    const [payError, setPayError] = useState<string | null>(null);
    const [showTransfer, setShowTransfer] = useState(false);
    const [fileKey, setFileKey] = useState(0);
    const transfer = useForm<{ transaction_ref: string; proof: File | null }>({ transaction_ref: "", proof: null });

    // Pay by bank transfer instead of card: the server makes the order, records a
    // pending payment with this proof for staff to confirm, then returns to My Orders.
    function submitTransfer(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        transfer.post(route("portal.quote-invoices.transfer", { token }), {
            forceFormData: true,
            onSuccess: () => setFileKey((k) => k + 1),
        });
    }

    function handlePay() {
        setPaying(true);
        setPayError(null);
        router.post(
            route("portal.quote-invoices.pay", { token }),
            {},
            {
                // A successful start never lands here: the server answers with
                // Inertia::location(), which sends the browser to Paystack.
                // This only runs when payment was refused — say why.
                onError: (errs) => setPayError((errs?.payment as string) || (Object.values(errs || {})[0] as string) || "We couldn't start the payment. Please try again."),
                onFinish: () => setPaying(false),
            }
        );
    }

    function handleLogout() {
        router.post(route("logout"), {}, { onFinish: () => window.location.assign(redirectTo) });
    }

    // Refusals arrive as validation errors (errors.payment) or as the
    // flash 'error' bootstrap/app.php makes from a 4xx abort.
    const shownError = payError || errors?.payment || flash?.error || null;
    const open = invoice.status === "sent";

    return (
        <>
            <Head title={`Invoice ${invoice.reference} - DAS Formation`}>
                <meta name="robots" content="noindex,nofollow" />
            </Head>

            <div className="min-h-screen overflow-x-hidden bg-white font-sans antialiased">
                <ScrollMeter containerRef={null} />
                <Header3 />

                <section className="relative overflow-hidden bg-gradient-to-r from-[#18172b] to-[#0b0924]">
                    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-10">
                        <div className="max-w-3xl">
                            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/50">
                                <span className="h-px w-6 bg-white/40" /> Invoice {invoice.reference}
                            </span>
                            <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight text-white sm:text-4xl">
                                {invoice.name ? `Hi ${invoice.name.split(" ")[0]}, your invoice is ready` : "Your invoice is ready"}
                            </h1>
                            <p className="mt-3 text-[15px] leading-relaxed text-white/60">
                                Review what we've quoted for you, then log in or create an account to pay securely online. Your order will appear
                                under My Orders as soon as payment goes through.
                            </p>
                        </div>
                    </div>
                </section>

                <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
                    <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
                        {/* The invoice */}
                        <div className="rounded-2xl border border-[#0A1F1C]/10 bg-white shadow-xs">
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#0A1F1C]/8 p-5 sm:p-6">
                                <div>
                                    <p className="text-[12px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">Billed to</p>
                                    <p className="mt-1 text-[15px] font-semibold text-[#0A1F1C]">{invoice.name}</p>
                                    <p className="break-all text-[13px] text-[#0A1F1C]/55">{invoice.email}</p>
                                </div>
                                <div className="text-right text-[12.5px] text-[#0A1F1C]/55">
                                    <p>
                                        Invoice <span className="font-semibold text-[#0A1F1C]">{invoice.reference}</span>
                                    </p>
                                    {invoice.issued_at && <p className="mt-0.5">Issued {longDate(invoice.issued_at)}</p>}
                                    {invoice.expires_at && <p className="mt-0.5">Valid until {longDate(invoice.expires_at)}</p>}
                                </div>
                            </div>

                            <ul className="divide-y divide-[#0A1F1C]/8">
                                {invoice.lines.map((line, i) => (
                                    <li key={i} className="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
                                        <span className="min-w-0 break-words text-[14.5px] font-medium text-[#0A1F1C]">{line.name}</span>
                                        <span className="shrink-0 text-[14.5px] font-semibold text-[#0A1F1C]">{formatNaira(line.amount)}</span>
                                    </li>
                                ))}
                            </ul>

                            <div className="flex items-center justify-between gap-4 border-t border-[#0A1F1C]/10 bg-[#373461]/[0.04] px-5 py-4 sm:px-6">
                                <span className="text-[13px] font-semibold uppercase tracking-wide text-[#0A1F1C]/55">Total</span>
                                <span className="text-[22px] font-bold text-[#373461]">{formatNaira(invoice.total)}</span>
                            </div>

                            {invoice.notes && (
                                <div className="border-t border-[#0A1F1C]/8 px-5 py-4 sm:px-6">
                                    <p className="text-[12px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">Note from our team</p>
                                    <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-[#0A1F1C]/70">{invoice.notes}</p>
                                </div>
                            )}
                        </div>

                        {/* What the visitor can do */}
                        <div className="space-y-4 lg:sticky lg:top-24">
                            {invoice.status === "paid" && (
                                <div className="rounded-2xl border border-emerald-600/25 bg-emerald-50 p-5">
                                    <p className="flex items-center gap-2 text-[14px] font-semibold text-emerald-800">
                                        <CheckCircle2 size={18} /> This invoice has been paid
                                    </p>
                                    <p className="mt-1 text-[12.5px] leading-relaxed text-emerald-800/80">
                                        Thank you. You can follow progress on your services under My Orders.
                                    </p>
                                    <a
                                        href={ordersUrl}
                                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-4 py-2.5 text-[13.5px] font-semibold text-white"
                                    >
                                        Go to My Orders <ArrowRight size={15} />
                                    </a>
                                </div>
                            )}

                            {invoice.status === "cancelled" && (
                                <Notice tone="error">
                                    <span className="flex items-center gap-2 font-semibold">
                                        <XCircle size={16} /> This invoice has been cancelled
                                    </span>
                                    <span className="mt-1 block text-[#0A1F1C]/60">
                                        Please reply to the email we sent you, or contact us, and we'll issue an updated one.
                                    </span>
                                </Notice>
                            )}

                            {invoice.status === "expired" && (
                                <Notice tone="error">
                                    <span className="flex items-center gap-2 font-semibold">
                                        <XCircle size={16} /> This invoice has expired
                                    </span>
                                    <span className="mt-1 block text-[#0A1F1C]/60">
                                        It was valid until {longDate(invoice.expires_at)}. Contact us and we'll send you a fresh one.
                                    </span>
                                </Notice>
                            )}

                            {open && shownError && <Notice tone="error">{shownError}</Notice>}
                            {open && flash?.status && <Notice tone="success">{flash.status}</Notice>}

                            {open && viewer.state === "guest" && (
                                <InlineAuth invoice={invoice} redirectTo={redirectTo} hasAccount={viewer.has_account} />
                            )}

                            {open && viewer.state === "unverified" && <EmailVerifyPanel email={auth?.user?.email ?? invoice.email} />}

                            {open && viewer.state === "wrong_account" && (
                                <div className="rounded-2xl border border-[#34325d]/15 bg-[#34325d]/5 p-4 sm:p-5">
                                    <p className="text-[14px] font-semibold text-[#0A1F1C]">This invoice belongs to another account</p>
                                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#0A1F1C]/60">
                                        You're signed in as <span className="font-semibold">{auth?.user?.email}</span>, but this invoice was issued to{" "}
                                        <span className="font-semibold">{invoice.email}</span>. Log out and sign in with that address to pay it.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-4 py-2.5 text-[13.5px] font-semibold text-white"
                                    >
                                        Log out and switch account
                                    </button>
                                </div>
                            )}

                            {open && viewer.state === "not_client" && (
                                <div className="rounded-2xl border border-[#34325d]/15 bg-[#34325d]/5 p-4 sm:p-5">
                                    <p className="text-[14px] font-semibold text-[#0A1F1C]">Sign in with a client account to pay</p>
                                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#0A1F1C]/60">
                                        You're signed in with a staff-type account, which can't pay invoices. Log out, then sign in or register with{" "}
                                        <span className="font-semibold">{invoice.email}</span>.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-4 py-2.5 text-[13.5px] font-semibold text-white"
                                    >
                                        Log out
                                    </button>
                                </div>
                            )}

                            {open && viewer.state === "ready" && (
                                <div className="rounded-2xl border border-[#0A1F1C]/10 bg-white p-5 shadow-xs">
                                    <div className="flex items-baseline justify-between">
                                        <span className="text-[13px] font-semibold text-[#0A1F1C]/55">Amount due</span>
                                        <span className="text-[24px] font-bold text-[#373461]">{formatBase(invoice.total)}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handlePay}
                                        disabled={paying}
                                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-5 py-3 text-[14.5px] font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {paying ? (
                                            <>
                                                <Loader2 size={15} className="animate-spin" /> Starting payment…
                                            </>
                                        ) : (
                                            <>
                                                Pay {formatBase(invoice.total)} <ArrowRight size={15} />
                                            </>
                                        )}
                                    </button>
                                    <CurrencyNote className="mt-3 text-center" />
<p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-[#0A1F1C]/45">
                                        <ShieldCheck size={13} /> Secure card payment by Paystack. You'll return to My Orders afterwards.
                                    </p>

                                    {bank && (
                                        <div className="mt-5 border-t border-[#0A1F1C]/10 pt-4">
                                            <div className="text-center text-[12px] uppercase tracking-wide text-[#0A1F1C]/50">or pay by bank transfer</div>
                                            {!showTransfer ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setShowTransfer(true)}
                                                    className="mt-3 w-full rounded-full border border-[#0A1F1C]/15 px-5 py-3 text-[14px] font-semibold text-[#0A1F1C]/80 hover:bg-[#0A1F1C]/[0.03]"
                                                >
                                                    Pay {formatBase(invoice.total)} by bank transfer
                                                </button>
                                            ) : (
                                                <form onSubmit={submitTransfer} className="mt-3 space-y-2.5">
                                                    <div className="rounded-xl bg-[#0A1F1C]/[0.03] px-3.5 py-2.5 text-[13.5px] text-[#0A1F1C]/85">
                                                        <div>
                                                            Transfer {formatBase(invoice.total)} to <span className="font-semibold">{bank.name}</span>
                                                        </div>
                                                        <div>
                                                            {bank.account_name} · <span className="font-semibold">{bank.account_number}</span>
                                                        </div>
                                                        <div className="mt-1 text-[12px] text-[#0A1F1C]/55">Use {invoice.reference} as the transfer narration.</div>
                                                    </div>
                                                    <input
                                                        placeholder="Transaction reference"
                                                        value={transfer.data.transaction_ref}
                                                        onChange={(e) => transfer.setData("transaction_ref", e.target.value)}
                                                        className="w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] outline-none focus:border-[#373461]"
                                                    />
                                                    {transfer.errors.transaction_ref && <p className="text-[12px] font-medium text-[#B3401F]">{transfer.errors.transaction_ref}</p>}
                                                    <label className="block text-[12.5px] font-semibold text-[#0A1F1C]/70">
                                                        Proof of payment <span className="text-[#B3401F]">*</span>
                                                        <input
                                                            key={fileKey}
                                                            type="file"
                                                            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                                            onChange={(e) => transfer.setData("proof", e.target.files?.[0] ?? null)}
                                                            className="mt-1 block w-full text-[13px] font-normal"
                                                        />
                                                        <span className="mt-0.5 block text-[12px] font-normal text-[#0A1F1C]/55">
                                                            Your bank receipt or a screenshot of the transfer — PDF, JPG or PNG, up to 10 MB.
                                                        </span>
                                                    </label>
                                                    {transfer.errors.proof && <p className="text-[12px] font-medium text-[#B3401F]">{transfer.errors.proof}</p>}
                                                    <div className="flex gap-2">
                                                        <button type="button" onClick={() => setShowTransfer(false)} className="rounded-full border border-[#0A1F1C]/15 px-5 py-2.5 text-[13.5px] font-semibold text-[#0A1F1C]/70">
                                                            Cancel
                                                        </button>
                                                        <button
                                                            disabled={transfer.processing || !transfer.data.transaction_ref || !transfer.data.proof}
                                                            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0A1F1C]/10 px-5 py-2.5 text-[13.5px] font-semibold text-[#0A1F1C] disabled:opacity-50"
                                                        >
                                                            {transfer.processing ? (
                                                                <>
                                                                    <Loader2 size={14} className="animate-spin" /> Submitting…
                                                                </>
                                                            ) : (
                                                                "I've made the transfer"
                                                            )}
                                                        </button>
                                                    </div>
                                                </form>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                <CTAFooter />
            </div>
        </>
    );
}
