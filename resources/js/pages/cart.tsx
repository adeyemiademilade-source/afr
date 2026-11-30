import ChargesEstimate from '@/components/charges-estimate';
import CurrencyNote from '@/components/currency-note';
import { Head, usePage, useForm, router } from "@inertiajs/react";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, ShoppingBag, Trash2 } from "lucide-react";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";
import ScrollMeter from "@/components/ui/scroll-meter";
import GoogleLoginButton from "@/components/google-login-button";
import { route } from "@/lib/route";
import { useCheckoutCopy } from "@/lib/use-checkout-copy";
import { fill } from "@/lib/section-content";
import { send as sendVerification } from "@/routes/verification";
import { formatNaira, iconForFeature } from "@/lib/package-display";
import { getCartDomain, getCartItems, getCartServiceDomain, getCartPackageId, removeFromCart, removePackageFromCart, clearCart, onCartChange } from "@/lib/cart";

/**
 * Public cart page — the session cart (App\Support\SessionCart, via
 * resources/js/lib/cart.js), resolved against the `services` and `packages` props already shared
 * globally on every Inertia request (see PackagesPageController::
 * activeServices()/activePackages()), so a stored id can never show a
 * stale price here. Modeled on yourcompanyformations.co.uk's cart:
 * browse and add freely as a guest, remove items, then check out —
 * checkout is the one step that needs an account, which is what the
 * inline auth panel below is for (CartController::checkout(),
 * routes/client.php gates it behind `auth`+`verified`).
 *
 * PACKAGES — a cart holds at most one package alongside any number of
 * a-la-carte services (see cart.js's doc comment for why only one).
 * Checking out with a package in the cart follows the exact same
 * stages as a services-only cart — add to cart → log in/create an
 * account → pay → answer intake questions afterward in the client
 * portal — rather than the "Get started" wizard's front-loaded
 * name/domain-availability + intake flow. See CartController::
 * checkout()'s doc comment for what that trade-off means for packages
 * whose service_type normally needs a CAC name or domain check.
 *
 * Same single-column, fully-scrollable shape as every other marketing
 * page — no sidebar.
 *
 * INLINE AUTH — same "browse first, gate at the final action" flow and
 * the same X-Inline-Auth + redirect_to mechanism OrderModal already
 * uses (see its doc comment), just laid out as a page section instead
 * of a modal, since /cart is already a full page rather than something
 * opened over another page. redirect_to is hardcoded to "/cart" (not
 * built from window.location like OrderModal's buildResumeUrl()) —
 * this page has no query-string state worth preserving, so there's
 * nothing else to carry across the round trip. The cart itself
 * (server session) survives the navigation on its own.
 */

const DEFAULT_CART_COPY = {
    eyebrow: "Cart",
    title: "Your cart",
    subtitleReady: "{count} {items} ready to check out.",
    itemOne: "item",
    itemMany: "items",
    subtitleEmpty: "Add a service or package from any service/package page and it'll show up here.",
    emptyTitle: "Your cart is empty",
    browseServicesLabel: "Browse services",
    browsePackagesLabel: "Browse packages",
    clearLabel: "Clear cart",
    clearConfirmText: "Remove everything from your cart?",
    clearYesLabel: "Yes, clear it",
    clearKeepLabel: "Keep items",
    summaryLabel: "Order summary",
    subtotalLabel: "Subtotal ({count} {items})",
    quoteNote: "{count} {items} in your cart need a custom quote and won't be included in checkout:",
    checkoutLabel: "Proceed to checkout",
    startingLabel: "Starting checkout…",
    checkoutError: "We couldn't start checkout. Please try again.",
    unauthorizedError:
        "Checkout is only available to client accounts, and you're signed in with a different type of account (e.g. admin or staff). Log out, then sign in or register with a client account to pay.",
    quoteNeededLabel: "Quote needed",
    packageBadge: "Package",
    bundledServicesLabel: "{count} bundled {services}",
    serviceOne: "service",
    serviceMany: "services",
    verifyTitle: "Verify your email to check out",
    verifyBody: "We sent a verification link to your email. Confirm it, then come back here to finish checking out.",
    resentMessage: "Verification email resent.",
    resendError: "Couldn't resend the email — please try again in a moment.",
    stillUnverifiedError: "Still not verified — check your inbox, or resend the link below.",
    statusError: "Couldn't check status — please try again in a moment.",
};

async function checkEmailVerified() {
    const { data } = await axios.get("/email/verification-status");
    return Boolean(data.verified);
}

function FieldInput({ id, label, type = "text", value, onChange, error, rightSlot, autoComplete }) {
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
                    autoComplete={autoComplete}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-[14px] outline-none transition-colors focus:border-[#373461] ${error ? "border-[#B3401F]" : "border-[#0A1F1C]/15"}`}
                />
                {rightSlot}
            </div>
            {error && <p className="mt-1 text-[12px] font-medium text-[#B3401F]">{error}</p>}
        </div>
    );
}

/** Shown once logged in but not yet email-verified — checkout is gated behind the 'verified' middleware, same as every other portal action. */
function EmailVerifyPanel() {
    const copy = useCheckoutCopy("cart_page", DEFAULT_CART_COPY);
    const [resending, setResending] = useState(false);
    const [checking, setChecking] = useState(false);
    const [resent, setResent] = useState(false);
    const [error, setError] = useState(null);

    async function resend() {
        setResending(true);
        setError(null);
        try {
            await axios.post(sendVerification.url(), {}, { headers: { Accept: "application/json" } });
            setResent(true);
        } catch {
            setError(copy.resendError);
        } finally {
            setResending(false);
        }
    }

    async function checkNow() {
        setChecking(true);
        setError(null);
        try {
            if (await checkEmailVerified()) {
                router.reload({ only: ["auth"] });
            } else {
                setError(copy.stillUnverifiedError);
            }
        } catch {
            setError(copy.statusError);
        } finally {
            setChecking(false);
        }
    }

    return (
        <div className="mt-5 rounded-2xl border border-[#34325d]/15 bg-[#34325d]/5 p-4">
            <p className="text-[13.5px] font-semibold text-[#0A1F1C]">{copy.verifyTitle}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#0A1F1C]/55">
                {copy.verifyBody}
            </p>
            {resent && <p className="mt-2 text-[12.5px] font-medium text-[#373461]">{copy.resentMessage}</p>}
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

/** Inline login/create-account panel — required before checkout can run. */
function InlineAuth() {
    const [authStep, setAuthStep] = useState("login");
    const [showPassword, setShowPassword] = useState(false);

    const loginForm = useForm({ email: "", password: "", remember: false, redirect_to: "/cart" });
    const signupForm = useForm({ name: "", email: "", password: "", password_confirmation: "", terms: false, redirect_to: "/cart" });

    function submitLogin(e) {
        e.preventDefault();
        loginForm.post(route("login"), {
            preserveScroll: true,
            preserveState: true,
            headers: { "X-Inline-Auth": "true" },
        });
    }

    function submitSignup(e) {
        e.preventDefault();
        signupForm.post(route("register"), {
            preserveScroll: true,
            preserveState: true,
            headers: { "X-Inline-Auth": "true" },
        });
    }

    return (
        <div className="mt-5 rounded-2xl border border-[#34325d]/15 bg-[#34325d]/5 p-4 sm:p-5">
            <p className="text-[13.5px] font-semibold text-[#0A1F1C]">
                {authStep === "login" ? "Log in to check out" : "Create an account to check out"}
            </p>
            <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">Your cart will still be here once you're signed in.</p>

            <div className="mt-4">
                <GoogleLoginButton redirectTo="/cart" />
                <div className="my-3 flex items-center gap-3 text-[10.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/35">
                    <span className="h-px flex-1 bg-[#0A1F1C]/10" />
                    or use email
                    <span className="h-px flex-1 bg-[#0A1F1C]/10" />
                </div>
            </div>

            {authStep === "login" ? (
                <form onSubmit={submitLogin} className="space-y-3">
                    <FieldInput
                        id="cart-login-email"
                        label="Email address"
                        type="email"
                        autoComplete="email"
                        value={loginForm.data.email}
                        onChange={(e) => loginForm.setData("email", e.target.value)}
                        error={loginForm.errors.email}
                    />
                    <FieldInput
                        id="cart-login-password"
                        label="Password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={loginForm.data.password}
                        onChange={(e) => loginForm.setData("password", e.target.value)}
                        error={loginForm.errors.password}
                        rightSlot={
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        }
                    />
                    <button
                        type="submit"
                        disabled={loginForm.processing}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#373461] px-4 py-2.5 text-[13.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loginForm.processing ? <Loader2 size={14} className="animate-spin" /> : <Lock size={13} />}
                        <span>Sign in & check out</span>
                    </button>
                    <p className="text-center text-[12.5px] text-[#0A1F1C]/45">
                        New here?{" "}
                        <button type="button" onClick={() => setAuthStep("signup")} className="font-semibold text-[#373461]">
                            Create an account
                        </button>
                    </p>
                </form>
            ) : (
                <form onSubmit={submitSignup} className="space-y-3">
                    <FieldInput
                        id="cart-signup-name"
                        label="Full name"
                        autoComplete="name"
                        value={signupForm.data.name}
                        onChange={(e) => signupForm.setData("name", e.target.value)}
                        error={signupForm.errors.name}
                    />
                    <FieldInput
                        id="cart-signup-email"
                        label="Email address"
                        type="email"
                        autoComplete="email"
                        value={signupForm.data.email}
                        onChange={(e) => signupForm.setData("email", e.target.value)}
                        error={signupForm.errors.email}
                    />
                    <FieldInput
                        id="cart-signup-password"
                        label="Password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={signupForm.data.password}
                        onChange={(e) => signupForm.setData("password", e.target.value)}
                        error={signupForm.errors.password}
                        rightSlot={
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        }
                    />
                    <FieldInput
                        id="cart-signup-password-confirm"
                        label="Confirm password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={signupForm.data.password_confirmation}
                        onChange={(e) => signupForm.setData("password_confirmation", e.target.value)}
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
                        <span>Create account & check out</span>
                    </button>
                    <p className="text-center text-[12.5px] text-[#0A1F1C]/45">
                        Already have an account?{" "}
                        <button type="button" onClick={() => setAuthStep("login")} className="font-semibold text-[#373461]">
                            Log in
                        </button>
                    </p>
                </form>
            )}
        </div>
    );
}

function CartRow({ item, onRemove }) {
    const copy = useCheckoutCopy("cart_page", DEFAULT_CART_COPY);
    const Icon = iconForFeature(item.name);
    const priceEl =
        item.price === null || item.price === undefined ? (
            <span className="text-[13px] font-semibold text-[#0A1F1C]/45">{copy.quoteNeededLabel}</span>
        ) : (
            <span className="text-[15px] font-bold text-[#373461]">{formatNaira(item.price)}</span>
        );
    return (
        <div className="group flex items-start gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A1F1C]/14 hover:shadow-md sm:items-center sm:gap-4 sm:p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#373461]/10 sm:h-11 sm:w-11">
                <Icon size={18} className="text-[#373461]" />
            </span>
            <div className="min-w-0 flex-1">
                <a href={"/services/" + item.slug} className="block break-words text-[14.5px] font-semibold leading-snug text-[#0A1F1C] hover:text-[#373461] sm:truncate sm:text-[15px]">
                    {item.name}
                </a>
                {item.service_type?.name && (
                    <p className="mt-0.5 text-[12.5px] text-[#0A1F1C]/45">{item.service_type.name}</p>
                )}
                {item.cartDomain?.name && (
                    <p className="mt-0.5 break-all text-[12.5px] font-medium text-[#373461]">
                        Domain: {item.cartDomain.name}
                        {item.cartDomain.search_id ? " ✓ availability checked" : ""}
                    </p>
                )}
                {/* Mobile: price sits under the name so the name gets the full row width */}
                <div className="mt-1.5 sm:hidden">{priceEl}</div>
            </div>
            <div className="hidden shrink-0 text-right sm:block">{priceEl}</div>
            <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.name} from cart`}
                className="shrink-0 rounded-full p-2 text-[#0A1F1C]/35 transition-colors hover:bg-[#B3401F]/8 hover:text-[#B3401F]"
            >
                <Trash2 size={16} />
            </button>
        </div>
    );
}

/** Same row shape as CartRow, for the single package a cart can hold (see cart.js's doc comment). Links to the package's own /packages/{slug} detail page (falls back to the /packages listing if it has no slug) and always has a price — packages don't have the a-la-carte "quote needed" state a null-priced service can. */
function PackageCartRow({ pkg, onRemove, domain }) {
    const copy = useCheckoutCopy("cart_page", DEFAULT_CART_COPY);
    const Icon = iconForFeature(pkg.name);
    const serviceCount = pkg.services?.length || 0;
    const priceEl = <span className="text-[15px] font-bold text-[#373461]">{formatNaira(pkg.price)}</span>;
    return (
        <div className="group flex items-start gap-3 rounded-2xl border border-[#373461]/25 bg-[#373461]/[0.03] p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:items-center sm:gap-4 sm:p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#373461]/15 sm:h-11 sm:w-11">
                <Icon size={18} className="text-[#373461]" />
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <a
                        href={pkg.slug ? "/packages/" + pkg.slug : "/packages"}
                        className="break-words text-[14.5px] font-semibold leading-snug text-[#0A1F1C] hover:text-[#373461] sm:truncate sm:text-[15px]"
                    >
                        {pkg.name}
                    </a>
                    <span className="shrink-0 rounded-full bg-[#373461]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#373461]">{copy.packageBadge}</span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[#0A1F1C]/45">{fill(copy.bundledServicesLabel, { count: serviceCount, services: serviceCount === 1 ? copy.serviceOne : copy.serviceMany })}</p>
                {domain?.name && (
                    <p className="mt-0.5 break-all text-[12.5px] font-medium text-[#373461]">
                        Domain: {domain.name}
                        {domain.search_id ? " ✓ availability checked" : ""}
                    </p>
                )}
                <div className="mt-1.5 sm:hidden">{priceEl}</div>
            </div>
            <div className="hidden shrink-0 text-right sm:block">{priceEl}</div>
            <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove ${pkg.name} from cart`}
                className="shrink-0 rounded-full p-2 text-[#0A1F1C]/35 transition-colors hover:bg-[#B3401F]/8 hover:text-[#B3401F]"
            >
                <Trash2 size={16} />
            </button>
        </div>
    );
}

export default function CartPage() {
    const copy = useCheckoutCopy("cart_page", DEFAULT_CART_COPY);
    const { services, packages, auth, errors, flash } = usePage().props as any;

    const [cartServiceIds, setCartServiceIds] = useState([]);
    const [, setCartTick] = useState(0);
    const [cartPackageId, setCartPackageId] = useState(null);
    const [cartDomain, setCartDomain] = useState(null);
    const [checkingOut, setCheckingOut] = useState(false);
    const [checkoutError, setCheckoutError] = useState<string | null>(null);
    const [confirmingClear, setConfirmingClear] = useState(false);

    useEffect(() => {
        function refresh() {
            setCartServiceIds(getCartItems().map((i) => i.service_id));
            setCartTick((t) => t + 1);
            setCartPackageId(getCartPackageId());
            setCartDomain(getCartDomain());
        }
        refresh();
        return onCartChange(refresh);
    }, []);

    // The standalone domain service has no catalog price — when the cart
    // carries a checked domain for it, that domain's price is used (and the
    // server recomputes it at checkout). `cartDomain` on the item feeds the row.
    const items = cartServiceIds
        .map((id) => {
            const svc = (services || []).find((s) => s.id === id);
            if (!svc) return null;
            const carried = getCartServiceDomain(id);
            return carried ? { ...svc, cartDomain: carried, price: svc.price ?? carried.price ?? null } : svc;
        })
        .filter(Boolean);

    const cartPackage = cartPackageId ? (packages || []).find((p) => p.id === cartPackageId) : null;

    const unpriced = items.filter((i) => i.price === null || i.price === undefined);
    const priced = items.filter((i) => i.price !== null && i.price !== undefined);
    // Packages always have a fixed price (Package::price is required,
    // unlike Service::price which can be null for quote-only services)
    // — no "unpriced" case to account for here.
    const subtotal = priced.reduce((sum, i) => sum + Number(i.price || 0), 0) + Number(cartPackage?.price || 0);

    const totalItemCount = items.length + (cartPackage ? 1 : 0);

    function handleRemove(id) {
        removeFromCart(id);
    }

    function handleRemovePackage() {
        removePackageFromCart();
    }

    function handleClear() {
        clearCart();
        setConfirmingClear(false);
    }

    function handleCheckout() {
        if (!auth?.user) return;
        setCheckingOut(true);
        setCheckoutError(null);
        router.post(
            route("portal.cart.checkout"),
            // Nothing to send — checkout builds the order from the session
            // cart on the server (CartController::checkout()).
            {},
            {
                // A successful start never lands here: the server answers with
                // Inertia::location(), which navigates the browser straight to
                // Paystack. This only runs when checkout was refused — surface
                // why instead of leaving the button silently re-enabled.
                onError: (errs) => setCheckoutError(
                    errs?.payment || Object.values(errs || {})[0] as string || copy.checkoutError
                ),
                onFinish: () => setCheckingOut(false),
            }
        );
    }

    // Checkout can be refused in two different shapes, and both must
    // reach the visitor or the button just looks dead:
    //  1. validation-style errors (errors.payment / onError above) — e.g. a
    //     failed Paystack initialise;
    //  2. the flash 'error' — bootstrap/app.php turns every 4xx abort() on an
    //     Inertia request (empty cart, no client profile, wrong role...) into
    //     back()->with('error', ...). That flash is only rendered by the
    //     sidebar layout, which this marketing page doesn't use, so without
    //     this it was silently swallowed.
    const rawFlashError: string | null = flash?.error ?? null;
    const flashError =
        rawFlashError === "Unauthorized action."
            ? copy.unauthorizedError
            : rawFlashError;
    const shownCheckoutError = checkoutError || errors?.payment || flashError || null;

    const isVerified = Boolean(auth?.user?.email_verified_at);

    return (
        <>
            <Head title="Your cart - DAS Formation" />

            <div className="font-sans antialiased bg-white min-h-screen overflow-x-hidden">
                <ScrollMeter containerRef={null} />
                <Header3 />

                {/* Hero — same dark gradient band as /contacts, rather than
                    a flat off-white panel, for a more premium opening.
                    Container matches header/footer's own max-w-7xl so
                    section edges line up; the text itself stays inside an
                    inner max-w-3xl (same pattern /contacts' hero uses) so
                    it doesn't stretch edge-to-edge at that width. */}
                <section className="relative overflow-hidden bg-gradient-to-r from-[#18172b] to-[#0b0924]">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-10 sm:py-20">
                        <div className="max-w-3xl">
                            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/50">
                                <span className="h-px w-6 bg-white/40" /> {copy.eyebrow}
                            </span>
                            <h1 className="mt-4 font-serif text-3xl sm:text-4xl font-semibold leading-tight text-white">
                                {copy.title}
                            </h1>
                            <p className="mt-3 text-[15px] leading-relaxed text-white/60">
                                {totalItemCount > 0
                                    ? fill(copy.subtitleReady, { count: totalItemCount, items: totalItemCount === 1 ? copy.itemOne : copy.itemMany })
                                    : copy.subtitleEmpty}
                            </p>
                        </div>
                    </div>
                </section>

                <section className="bg-white">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-8 sm:py-16">
                        {totalItemCount === 0 ? (
                            <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-gray-100 bg-gray-50/50 px-6 py-16 text-center">
                                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#373461]/15">
                                    <ShoppingBag size={24} className="text-[#373461]" />
                                </span>
                                <p className="mt-4 text-[15px] font-medium text-[#0A1F1C]/70">{copy.emptyTitle}</p>
                                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                                    <a
                                        href="/services"
                                        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#34325d] px-6 py-3 text-[14px] font-semibold text-white shadow-lg shadow-[#34325d]/20 transition-colors hover:bg-[#141327]"
                                    >
                                        {copy.browseServicesLabel} <ArrowRight size={14} />
                                    </a>
                                    <a
                                        href="/packages"
                                        className="inline-flex items-center justify-center gap-2 rounded-full border border-[#34325d]/25 px-6 py-3 text-[14px] font-semibold text-[#34325d] transition-colors hover:bg-[#34325d]/5"
                                    >
                                        {copy.browsePackagesLabel} <ArrowRight size={14} />
                                    </a>
                                </div>
                            </div>
                        ) : (
                            <div className="grid gap-8 lg:grid-cols-3">
                                <div className="space-y-3 lg:col-span-2">
                                    <div className="flex flex-wrap items-center justify-end gap-2 text-[13px]">
                                        {confirmingClear ? (
                                            <>
                                                <span className="w-full text-right text-[#0A1F1C]/60 sm:w-auto">{copy.clearConfirmText}</span>
                                                <button
                                                    type="button"
                                                    onClick={handleClear}
                                                    className="rounded-full bg-[#B3401F] px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-[#8f3318]"
                                                >
                                                    {copy.clearYesLabel}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmingClear(false)}
                                                    className="rounded-full border border-[#0A1F1C]/15 px-3.5 py-1.5 font-semibold text-[#0A1F1C]/60 transition-colors hover:bg-[#0A1F1C]/5"
                                                >
                                                    {copy.clearKeepLabel}
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setConfirmingClear(true)}
                                                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold text-[#0A1F1C]/50 transition-colors hover:bg-[#B3401F]/8 hover:text-[#B3401F]"
                                            >
                                                <Trash2 size={14} /> {copy.clearLabel}
                                            </button>
                                        )}
                                    </div>
                                    {cartPackage && <PackageCartRow pkg={cartPackage} onRemove={handleRemovePackage} domain={cartDomain} />}
                                    {items.map((item) => (
                                        <CartRow key={item.id} item={item} onRemove={handleRemove} />
                                    ))}
                                </div>

                                <div className="lg:col-span-1">
                                    <div className="rounded-3xl border border-[#0A1F1C]/6 bg-white p-5 shadow-lg shadow-[#0A1F1C]/5 sm:p-7 lg:sticky lg:top-28">
                                        <div className="flex items-center gap-2">
                                            <span className="h-px w-5 bg-[#34325d]/50" />
                                            <p className="text-[12px] font-semibold uppercase tracking-widest text-[#34325d]">{copy.summaryLabel}</p>
                                        </div>
                                        <div className="mt-4 flex items-center justify-between gap-3 text-[14px] sm:text-[15px]">
                                            <span className="text-[#0A1F1C]/70">
                                                {fill(copy.subtotalLabel, { count: priced.length + (cartPackage ? 1 : 0), items: priced.length + (cartPackage ? 1 : 0) === 1 ? copy.itemOne : copy.itemMany })}
                                            </span>
                                            <span className="font-bold text-[#0A1F1C]">{formatNaira(subtotal)}</span>
                                        </div>
                                        <ChargesEstimate subtotal={subtotal} className="mt-2" />
                                        <CurrencyNote className="mt-2" />

                                        {unpriced.length > 0 && (
                                            <p className="mt-3 text-[12.5px] leading-relaxed text-[#0A1F1C]/50">
                                                {fill(copy.quoteNote, { count: unpriced.length, items: unpriced.length === 1 ? copy.itemOne : copy.itemMany })} {unpriced.map((i) => i.name).join(", ")}.
                                            </p>
                                        )}

                                        {shownCheckoutError && (
                                            <p role="alert" className="mt-4 rounded-xl border border-[#B3401F]/25 bg-[#B3401F]/5 px-3.5 py-2.5 text-[13px] font-medium leading-relaxed text-[#B3401F]">
                                                {shownCheckoutError}
                                            </p>
                                        )}

                                        {auth?.user && isVerified && (
                                            <button
                                                type="button"
                                                disabled={(priced.length === 0 && !cartPackage) || checkingOut}
                                                onClick={handleCheckout}
                                                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#34325d] py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-[#34325d]/20 transition-all hover:bg-[#141327] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.99]"
                                            >
                                                {checkingOut ? (
                                                    <>
                                                        <Loader2 size={15} className="animate-spin" /> {copy.startingLabel}
                                                    </>
                                                ) : (
                                                    <>
                                                        {copy.checkoutLabel} <ArrowRight size={15} />
                                                    </>
                                                )}
                                            </button>
                                        )}

                                        {auth?.user && !isVerified && <EmailVerifyPanel />}

                                        {!auth?.user && <InlineAuth />}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                <CTAFooter />
            </div>
        </>
    );
}