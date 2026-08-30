import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePage, useForm, router } from "@inertiajs/react";
import axios from "axios";
import { X, Lock, Loader2, Eye, EyeOff, ClipboardList, MailCheck } from "lucide-react";
import { OrderWizard } from "@/components/order-wizard";
import GoogleLoginButton from "@/components/google-login-button";
import { logout } from "@/routes";
import { send } from "@/routes/verification";

/**
 * Order Modal — the header's "Order a service" button opens this instead
 * of navigating to /orders/new. Mounts the exact same OrderWizard used by
 * pages/client/orders/New.tsx (see that component's doc comment), reading
 * packages/services from Inertia's globally-shared props (see
 * HandleInertiaRequests::share()) so this works from any page, not just
 * the client portal.
 *
 * AUTH GATING — why it's "sign in first", not "browse first" like
 * VirtualAddressModal:
 * OrderWizard's service track can involve attaching real files
 * (documents state, <input type="file">) before ever reaching a submit
 * step. Header3 renders on every page as a plain per-page import (not an
 * Inertia persistent layout — confirmed against how pages/business-
 * registration.tsx and pages/packages.tsx include it), so it fully
 * unmounts on every Inertia navigation, including the same-page redirect
 * an inline login/signup triggers. Any File objects held in memory at
 * that point would be lost — File instances can't be serialized into a
 * URL resume param the way VirtualAddressModal's simple package/service
 * id selection can. Gating sign-in/sign-up BEFORE OrderWizard ever
 * mounts (rather than threading a gate into the middle of its step
 * machine) sidesteps that risk entirely and keeps OrderWizard itself
 * untouched. Trade-off: a guest can't preview the catalog before signing
 * up here, unlike the virtual-address CTA. Resume-after-auth only needs
 * a plain boolean (see consumeOrderModalResume below) — no ids, no
 * selection state — since nothing is chosen yet at this point.
 *
 * VERIFICATION GATING — the same reasoning extends one step further:
 * routes/client.php gates every portal route (including order
 * submission) behind 'verified', not just 'auth'. An authenticated-but-
 * unverified user reaching OrderWizard would sail through the whole
 * wizard only to have the final submit redirected away to Fortify's
 * standalone verify-email page — exactly the full-page-navigation loss
 * the auth gate above exists to avoid, just deferred to a worse moment
 * (after they've filled in the form). So this modal has its own inline
 * "verify" stage, mirroring pages/auth/register.tsx +
 * VerifyEmailModal's polling pattern but rendered as a step within this
 * same modal shell instead of a separate nested dialog. Derived straight
 * off `auth.user.email_verified_at` on every render — that prop is
 * always fresh because getting here (via the auth step below, or by
 * opening this modal while already signed in) always involves at least
 * one real page load, so no separate "just resumed, might be stale"
 * signal is needed the way initialAuthed exists for the auth step.
 */

const BRAND = "#373461";
const POLL_INTERVAL_MS = 5000;

async function checkEmailVerified(): Promise<boolean> {
  const { data } = await axios.get("/email/verification-status");
  return Boolean(data.verified);
}

/**
 * Reads the resume marker this modal writes into the URL before sending
 * a guest to login/register, consuming and stripping it so a refresh or
 * back-nav doesn't re-trigger the resume. Distinct param name from
 * consumeVirtualAddressResume() in virtual-address-modal.tsx so the two
 * modals can never collide if both are somehow mid-flow in the same tab.
 */
export function consumeOrderModalResume(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get("order_continue") !== "1") return false;

  params.delete("order_continue");
  const rest = params.toString();
  window.history.replaceState(
    {},
    "",
    window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash
  );

  return true;
}

function resolveRoute(name: string, fallback: string) {
  // Uses Ziggy's global `route()` helper if present, otherwise falls back to a plain path.
  return typeof route === "function" ? route(name) : fallback;
}

function FieldInput({ id, label, type = "text", value, onChange, error, rightSlot, inputRef, autoComplete }: any) {
  return (
    <div>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          placeholder=" "
          className={`peer w-full rounded-xl border pt-6 pb-2.5 px-4 text-[15px] text-[#0A1F1C] outline-none transition ${
            rightSlot ? "pr-11" : "pr-4"
          } ${
            error
              ? "border-[#B3401F]/50"
              : "border-[#0A1F1C]/15 focus:border-[#373461] focus:ring-2 focus:ring-[#373461]/15"
          }`}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-4 top-4 text-[15px] text-[#0A1F1C]/40 transition-all peer-focus:top-2 peer-focus:text-[11px] peer-focus:text-[#373461] peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:text-[11px]"
        >
          {label}
        </label>
        {rightSlot}
      </div>
      {error && <p className="mt-1 text-[12px] font-medium text-[#B3401F]">{error}</p>}
    </div>
  );
}

interface OrderModalProps {
  onClose: () => void;
  /** Skips straight past the auth gate — used when consumeOrderModalResume() confirms the user just signed in/up to get here. */
  initialAuthed?: boolean;
}

export default function OrderModal({ onClose, initialAuthed = false }: OrderModalProps) {
  const { props: pageProps } = usePage<any>();
  const authedUser = pageProps?.auth?.user;
  const packages = pageProps?.packages || [];
  const services = pageProps?.services || [];

  const [authStep, setAuthStep] = useState<"login" | "signup">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isAuthed = !!authedUser || initialAuthed;

  // Only meaningful once isAuthed — a poll/manual check confirming
  // verification completed in THIS sitting, so the modal can advance to
  // the wizard without waiting for another full page load to refresh
  // auth.user.email_verified_at itself.
  const [locallyVerified, setLocallyVerified] = useState(false);
  const isVerified = authedUser ? !!authedUser.email_verified_at || locallyVerified : true;

  const stage: "auth" | "verify" | "wizard" = !isAuthed ? "auth" : isVerified ? "wizard" : "verify";

  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [checking, setChecking] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval>>();

  const loginForm = useForm({ email: "", password: "", remember: false, redirect_to: "" });
  const signupForm = useForm({ name: "", email: "", password: "", password_confirmation: "", terms: false, redirect_to: "" });

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
      clearTimeout(t);
    };
  }, [onClose, authStep]);

  // Same polling approach as VerifyEmailModal (register.tsx) — a plain
  // axios poll against the JSON-only status endpoint rather than
  // router.reload(), since reload() would re-visit whatever route this
  // modal happens to be open over, and on a guest-facing page (the
  // homepage, packages.tsx) that's an unnecessary full page re-render
  // just to check one boolean. Stops as soon as this stage is left, or
  // once verified.
  useEffect(() => {
    if (stage !== "verify") return;

    pollRef.current = setInterval(async () => {
      try {
        if (await checkEmailVerified()) {
          setLocallyVerified(true);
        }
      } catch {
        // Ignore — just try again next tick.
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(pollRef.current);
  }, [stage]);

  async function resendVerification() {
    setResending(true);
    setVerifyError(null);
    try {
      await axios.post(send.url(), {}, { headers: { Accept: "application/json" } });
      setResent(true);
    } catch {
      setVerifyError("Couldn't resend the email — please try again in a moment.");
    } finally {
      setResending(false);
    }
  }

  async function checkVerificationNow() {
    setChecking(true);
    setVerifyError(null);
    try {
      if (await checkEmailVerified()) {
        setLocallyVerified(true);
      } else {
        setVerifyError("Still not verified — check your inbox, or resend the link below.");
      }
    } catch {
      setVerifyError("Couldn't check status — please try again in a moment.");
    } finally {
      setChecking(false);
    }
  }

  // Lets someone stuck on the verify step (e.g. signed up with the wrong
  // address) back out and try a different account, rather than being
  // stuck staring at a modal they can only close and reopen into the
  // same state.
  function handleLogout() {
    router.post(logout().url);
  }

  function buildResumeUrl() {
    const params = new URLSearchParams(window.location.search);
    params.set("order_continue", "1");
    return window.location.pathname + "?" + params.toString();
  }

  function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    loginForm.transform((data) => ({ ...data, redirect_to: buildResumeUrl() }));
    loginForm.post(resolveRoute("login", "/login"), {
      preserveScroll: true,
      preserveState: true,
      headers: { "X-Inline-Auth": "true" },
    });
  }

  function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    signupForm.transform((data) => ({ ...data, redirect_to: buildResumeUrl() }));
    signupForm.post(resolveRoute("register", "/register"), {
      preserveScroll: true,
      preserveState: true,
      headers: { "X-Inline-Auth": "true" },
    });
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="absolute inset-0 bg-[#0A1F1C]/60 backdrop-blur-sm" />

      <div
        className={`relative w-full rounded-3xl bg-white p-1 shadow-2xl ${stage === "wizard" ? "max-w-2xl" : "max-w-lg"}`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Order a service"
      >
        <div className="overflow-y-auto p-6 max-h-[92vh]">
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
          >
            <X size={18} />
          </button>

          {stage === "wizard" ? (
            <div className="pt-2">
              <OrderWizard
                packages={packages}
                services={services}
                engagements={[]}
                preselect={{ track: null, package_id: null, service_id: null }}
              />
            </div>
          ) : stage === "verify" ? (
            <div className="pr-8">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: BRAND + "18" }}>
                  <MailCheck size={22} style={{ color: BRAND }} />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: BRAND }}>
                    Order a service
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                    Verify your email
                  </h3>
                  <p className="mt-1.5 text-[13px] text-[#0A1F1C]/50">
                    We've sent a verification link to {authedUser?.email ?? "your email address"}. Click it to
                    activate your account — this updates automatically once you do, and you'll drop straight into
                    your order.
                  </p>
                </div>
              </div>

              {resent && (
                <p className="mt-4 text-[13px] font-medium text-emerald-600">A new verification link has been sent.</p>
              )}
              {verifyError && <p className="mt-4 text-[13px] font-medium text-[#B3401F]">{verifyError}</p>}

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  onClick={checkVerificationNow}
                  disabled={checking}
                  className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ background: BRAND }}
                >
                  {checking && <Loader2 size={16} className="animate-spin" />}
                  I've verified — continue
                </button>
                <button
                  onClick={resendVerification}
                  disabled={resending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#0A1F1C]/15 py-3.5 text-[15px] font-semibold text-[#0A1F1C] transition hover:bg-[#0A1F1C]/5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resending && <Loader2 size={16} className="animate-spin" />}
                  Resend verification email
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mx-auto mt-1 text-[13px] font-semibold text-[#0A1F1C]/45 hover:text-[#0A1F1C]"
                >
                  Not you? Log out
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-4 pr-8">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: BRAND + "18" }}>
                  <ClipboardList size={22} style={{ color: BRAND }} />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: BRAND }}>
                    Order a service
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                    {authStep === "login" ? "Sign in to start your order" : "Create an account to start your order"}
                  </h3>
                  <p className="mt-1.5 text-[13px] text-[#0A1F1C]/50">
                    Once you're signed in you'll pick what you need — a business registration package or a
                    standalone service — and walk through it step by step.
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <GoogleLoginButton redirectTo={buildResumeUrl()} />
                <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wide text-[#0A1F1C]/35">
                  <span className="h-px flex-1 bg-[#0A1F1C]/10" />
                  or use email
                  <span className="h-px flex-1 bg-[#0A1F1C]/10" />
                </div>
              </div>

              {/* ── STEP: LOGIN ── */}
              {authStep === "login" && (
                <form onSubmit={handleLoginSubmit} className="mt-6">
                  <div className="space-y-3.5">
                    <FieldInput
                      id="order-login-email"
                      label="Email address"
                      type="email"
                      inputRef={inputRef}
                      autoComplete="email"
                      value={loginForm.data.email}
                      onChange={(e: any) => loginForm.setData("email", e.target.value)}
                      error={loginForm.errors.email}
                    />
                    <FieldInput
                      id="order-login-password"
                      label="Password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={loginForm.data.password}
                      onChange={(e: any) => loginForm.setData("password", e.target.value)}
                      error={loginForm.errors.password}
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      }
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loginForm.processing}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ background: BRAND }}
                  >
                    {loginForm.processing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Signing in…
                      </>
                    ) : (
                      <>
                        <Lock size={15} /> Sign in & continue
                      </>
                    )}
                  </button>
                  <p className="mt-3.5 text-center text-[13px] text-[#0A1F1C]/45">
                    New here?{" "}
                    <button type="button" onClick={() => setAuthStep("signup")} className="font-semibold" style={{ color: BRAND }}>
                      Create an account
                    </button>
                  </p>
                </form>
              )}

              {/* ── STEP: SIGNUP ── */}
              {authStep === "signup" && (
                <form onSubmit={handleSignupSubmit} className="mt-6">
                  <div className="space-y-3.5">
                    <FieldInput
                      id="order-signup-name"
                      label="Full name"
                      inputRef={inputRef}
                      autoComplete="name"
                      value={signupForm.data.name}
                      onChange={(e: any) => signupForm.setData("name", e.target.value)}
                      error={signupForm.errors.name}
                    />
                    <FieldInput
                      id="order-signup-email"
                      label="Email address"
                      type="email"
                      autoComplete="email"
                      value={signupForm.data.email}
                      onChange={(e: any) => signupForm.setData("email", e.target.value)}
                      error={signupForm.errors.email}
                    />
                    <FieldInput
                      id="order-signup-password"
                      label="Password"
                      type={showSignupPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={signupForm.data.password}
                      onChange={(e: any) => signupForm.setData("password", e.target.value)}
                      error={signupForm.errors.password}
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
                          aria-label={showSignupPassword ? "Hide password" : "Show password"}
                        >
                          {showSignupPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      }
                    />
                    <FieldInput
                      id="order-signup-password-confirm"
                      label="Confirm password"
                      type={showSignupPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={signupForm.data.password_confirmation}
                      onChange={(e: any) => signupForm.setData("password_confirmation", e.target.value)}
                      error={signupForm.errors.password_confirmation}
                    />
                    <label className="flex items-start gap-2.5 text-[13px] text-[#0A1F1C]/60">
                      <input
                        type="checkbox"
                        checked={signupForm.data.terms}
                        onChange={(e) => signupForm.setData("terms", e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25"
                      />
                      <span>I agree to the Terms of Service and Privacy Policy.</span>
                    </label>
                    {signupForm.errors.terms && (
                      <p className="text-[12.5px] font-medium text-[#B3401F]">{signupForm.errors.terms}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={signupForm.processing}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ background: BRAND }}
                  >
                    {signupForm.processing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Creating account…
                      </>
                    ) : (
                      <>
                        <Lock size={15} /> Create account & continue
                      </>
                    )}
                  </button>
                  <p className="mt-3.5 text-center text-[13px] text-[#0A1F1C]/45">
                    Already have an account?{" "}
                    <button type="button" onClick={() => setAuthStep("login")} className="font-semibold" style={{ color: BRAND }}>
                      Sign in
                    </button>
                  </p>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
