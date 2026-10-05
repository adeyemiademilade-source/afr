import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { usePage, useForm } from "@inertiajs/react";
import {
  X, ArrowLeft, ArrowRight, Lock, Loader2, Eye, EyeOff,
  CreditCard, ShieldCheck, MapPin, Package as PackageIcon, Layers,
} from "lucide-react";

/**
 * Virtual Address — Order Modal
 * Mirrors RegisterModal in pages/business-registration.tsx (same portal
 * shell, same select -> login/signup -> payment step machine, same
 * resume-after-auth trick) but adapted for picking a live virtual-address
 * package or a-la-carte service instead of searching a business name.
 *
 * Packages/services come from Inertia's globally shared props (see
 * HandleInertiaRequests::share() — 'packages'/'services' are shared on
 * every non-admin request), filtered down to the virtual-address ones:
 *   - Package.service_type === 'virtual_address'
 *   - Service.serviceType.slug === 'virtual-address'
 *
 * PAYMENT STEP IS NOT an Inertia form post. VirtualAddressOrderController
 * ::store() / ServiceOrderController::store() redirect straight to
 * Paystack's hosted checkout (an external domain) when pay_now=1 —
 * Inertia's XHR-based visits can't follow a cross-origin redirect, so
 * this step renders a plain, uncontrolled <form> and lets the browser do
 * a real full-page submit.
 */

const ACCENT = "#3B82F6"; // blue-500 — matches the rest of addressing-cta.jsx

/**
 * Reads the resume params this modal writes into the URL before sending
 * someone off to login/register, consuming and stripping them so a
 * refresh or back-nav doesn't re-trigger the resume. Distinct param
 * names from consumeResumeParams() in pages/business-registration.tsx
 * so the two modals can never collide if both are somehow mid-flow in
 * the same tab.
 */
export function consumeVirtualAddressResume() {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get("va_continue") !== "1") return null;

  const kind = params.get("va_kind");
  const id = params.get("va_id");
  params.delete("va_continue");
  params.delete("va_kind");
  params.delete("va_id");
  const rest = params.toString();
  window.history.replaceState(
    {},
    "",
    window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash
  );

  if (!kind || !id) return null;
  return { kind, id };
}

function formatNaira(amount) {
  const n = Number(amount);
  if (Number.isNaN(n)) return String(amount);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(n);
}

function resolveRoute(name, fallback) {
  // Uses Ziggy's global `route()` helper if present, otherwise falls back to a plain path.
  return typeof route === "function" ? route(name) : fallback;
}

function csrfToken() {
  if (typeof document === "undefined") return "";
  // Standard Laravel scaffold meta tag — adjust the selector if your
  // app.blade.php exposes the token differently.
  return document.querySelector('meta[name="csrf-token"]')?.content || "";
}

/* Small self-contained floating-label input, kept local so this modal
   doesn't depend on FloatingInput staying exported from
   pages/business-registration.tsx. */
function FieldInput({ id, label, type = "text", value, onChange, error, rightSlot, inputRef, autoComplete }) {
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
              : "border-[#0A1F1C]/15 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          }`}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-4 top-4 text-[15px] text-[#0A1F1C]/40 transition-all peer-focus:top-2 peer-focus:text-[11px] peer-focus:text-blue-500 peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:text-[11px]"
        >
          {label}
        </label>
        {rightSlot}
      </div>
      {error && <p className="mt-1 text-[12px] font-medium text-[#B3401F]">{error}</p>}
    </div>
  );
}

/**
 * @param {"select"|"login"|"signup"|"payment"} initialStep
 * @param {{kind: "package"|"service", item: object}|null} initialSelection
 *        Pre-resolved selection to open straight at the payment step —
 *        addressing-cta.jsx resolves this from consumeVirtualAddressResume()
 *        against the live packages/services props before opening the modal.
 */
export default function VirtualAddressModal({ onClose, initialStep = "select", initialSelection = null }) {
  const { props: pageProps } = usePage();
  const authedUser = pageProps?.auth?.user;

  const packages = (pageProps?.packages || []).filter((p) => p.service_type === "virtual_address");
  const services = (pageProps?.services || []).filter((s) => s.serviceType?.slug === "virtual-address");

  const [step, setStep] = useState(initialStep);
  const [selection, setSelection] = useState(initialSelection);
  const [tab, setTab] = useState("packages");
  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const inputRef = useRef(null);

  const loginForm = useForm({ email: "", password: "", remember: false, redirect_to: "" });
  const signupForm = useForm({ name: "", email: "", password: "", password_confirmation: "", terms: false, redirect_to: "" });

  useEffect(() => {
    function handleKey(e) {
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
  }, [onClose, step]);

  function buildResumeUrl() {
    const params = new URLSearchParams(window.location.search);
    params.set("va_continue", "1");
    params.set("va_kind", selection?.kind || "");
    params.set("va_id", String(selection?.item?.id || ""));
    return window.location.pathname + "?" + params.toString();
  }

  function handleContinue() {
    if (!selection) return;
    setStep(authedUser ? "payment" : "login");
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    loginForm.transform((data) => ({ ...data, redirect_to: buildResumeUrl() }));
    loginForm.post(resolveRoute("login", "/login"), {
      preserveScroll: true,
      preserveState: true,
      headers: { "X-Inline-Auth": "true" },
      onSuccess: () => setStep("payment"),
    });
  }

  function handleSignupSubmit(e) {
    e.preventDefault();
    signupForm.transform((data) => ({ ...data, redirect_to: buildResumeUrl() }));
    signupForm.post(resolveRoute("register", "/register"), {
      preserveScroll: true,
      preserveState: true,
      headers: { "X-Inline-Auth": "true" },
      onSuccess: () => setStep("payment"),
    });
  }

  const STEP_META = {
    select: { title: "Choose your virtual address plan" },
    login: { title: "Sign in to continue" },
    signup: { title: "Create an account to continue" },
    payment: { title: "Complete payment to activate your address" },
  };

  const isPackage = selection?.kind === "package";
  const price = selection?.item?.price;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="absolute inset-0 bg-[#0A1F1C]/60 backdrop-blur-sm" />

      <div
        className="relative w-full max-w-lg rounded-3xl bg-white p-1 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Virtual address order"
      >
        <div className="overflow-y-auto p-6 max-h-[96vh]">
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
          >
            <X size={18} />
          </button>

          {step !== "select" && (
            <button
              onClick={() => setStep("select")}
              aria-label="Back"
              className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
            >
              <ArrowLeft size={18} />
            </button>
          )}

          <div className={`flex items-start gap-4 pr-8 ${step !== "select" ? "pl-8" : ""}`}>
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
              style={{ background: ACCENT + "18" }}
            >
              <MapPin size={22} style={{ color: ACCENT }} />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: ACCENT }}>
                Virtual address
              </p>
              <h3 className="mt-1 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                {STEP_META[step].title}
              </h3>
            </div>
          </div>

          {/* ── STEP: SELECT ── */}
          {step === "select" && (
            <>
              <div className="mt-5 flex gap-2 rounded-full bg-[#0A1F1C]/5 p-1">
                <button
                  onClick={() => setTab("packages")}
                  className={`flex-1 rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                    tab === "packages" ? "bg-white shadow-sm text-[#0A1F1C]" : "text-[#0A1F1C]/50"
                  }`}
                >
                  Packages
                </button>
                <button
                  onClick={() => setTab("services")}
                  className={`flex-1 rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                    tab === "services" ? "bg-white shadow-sm text-[#0A1F1C]" : "text-[#0A1F1C]/50"
                  }`}
                >
                  Individual services
                </button>
              </div>

              <div className="mt-4 max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
                {tab === "packages" && packages.length === 0 && (
                  <p className="py-6 text-center text-[13px] text-[#0A1F1C]/40">
                    No virtual address packages are available right now.
                  </p>
                )}
                {tab === "packages" &&
                  packages.map((pkg) => {
                    const active = isPackage && selection?.item?.id === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        onClick={() => setSelection({ kind: "package", item: pkg })}
                        className="w-full rounded-2xl border p-4 text-left transition"
                        style={{
                          borderColor: active ? ACCENT : "rgba(10,31,28,0.09)",
                          background: active ? ACCENT + "08" : "#FFFFFF",
                          boxShadow: active ? `0 0 0 1px ${ACCENT}` : "0 1px 4px rgba(10,31,28,0.04)",
                        }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="flex items-center gap-1.5 text-[14px] font-bold text-[#0A1F1C]">
                              <PackageIcon size={14} style={{ color: ACCENT }} /> {pkg.name}
                            </p>
                            {pkg.tagline && <p className="mt-0.5 text-[12.5px] text-[#0A1F1C]/50">{pkg.tagline}</p>}
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-serif text-[15px] font-bold" style={{ color: ACCENT }}>
                              {formatNaira(pkg.price)}
                            </p>
                            <p className="text-[11px] text-[#0A1F1C]/40">
                              {String(pkg.billing_cycle || "").replace("_", "-")}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}

                {tab === "services" && services.length === 0 && (
                  <p className="py-6 text-center text-[13px] text-[#0A1F1C]/40">
                    No individual virtual address services are available right now.
                  </p>
                )}
                {tab === "services" &&
                  services.map((svc) => {
                    const active = !isPackage && selection?.item?.id === svc.id && selection?.kind === "service";
                    return (
                      <button
                        key={svc.id}
                        onClick={() => setSelection({ kind: "service", item: svc })}
                        className="w-full rounded-2xl border p-4 text-left transition"
                        style={{
                          borderColor: active ? ACCENT : "rgba(10,31,28,0.09)",
                          background: active ? ACCENT + "08" : "#FFFFFF",
                          boxShadow: active ? `0 0 0 1px ${ACCENT}` : "0 1px 4px rgba(10,31,28,0.04)",
                        }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="flex items-center gap-1.5 text-[14px] font-bold text-[#0A1F1C]">
                              <Layers size={14} style={{ color: ACCENT }} /> {svc.name}
                            </p>
                            {svc.description && (
                              <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[#0A1F1C]/50">{svc.description}</p>
                            )}
                          </div>
                          <p className="shrink-0 font-serif text-[15px] font-bold" style={{ color: ACCENT }}>
                            {formatNaira(svc.price)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
              </div>

              <button
                onClick={handleContinue}
                disabled={!selection}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ background: ACCENT }}
              >
                {selection ? (
                  <>
                    Continue with {selection.item.name} <ArrowRight size={15} />
                  </>
                ) : (
                  <>Select a plan to continue</>
                )}
              </button>
            </>
          )}

          {/* ── STEP: LOGIN ── */}
          {step === "login" && (
            <form onSubmit={handleLoginSubmit} className="mt-6">
              <p className="mb-4 text-[13px] text-[#0A1F1C]/55">
                Sign in to continue with{" "}
                <span className="font-semibold text-[#0A1F1C]/75">{selection?.item?.name}</span>.
              </p>
              <div className="space-y-3.5">
                <FieldInput
                  id="va-login-email"
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  inputRef={inputRef}
                  value={loginForm.data.email}
                  onChange={(e) => loginForm.setData("email", e.target.value)}
                  error={loginForm.errors.email}
                />
                <FieldInput
                  id="va-login-password"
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
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  }
                />
                <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/55">
                  <input
                    type="checkbox"
                    checked={loginForm.data.remember}
                    onChange={(e) => loginForm.setData("remember", e.target.checked)}
                    className="h-4 w-4 rounded border-[#0A1F1C]/20"
                  />
                  Remember me
                </label>
              </div>
              <button
                type="submit"
                disabled={loginForm.processing}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: ACCENT }}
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
                <button type="button" onClick={() => setStep("signup")} className="font-semibold" style={{ color: ACCENT }}>
                  Create an account
                </button>
              </p>
            </form>
          )}

          {/* ── STEP: SIGNUP ── */}
          {step === "signup" && (
            <form onSubmit={handleSignupSubmit} className="mt-6">
              <p className="mb-4 text-[13px] text-[#0A1F1C]/55">
                Create an account to continue with{" "}
                <span className="font-semibold text-[#0A1F1C]/75">{selection?.item?.name}</span>.
              </p>
              <div className="space-y-3.5">
                <FieldInput
                  id="va-signup-name"
                  label="Full name"
                  inputRef={inputRef}
                  autoComplete="name"
                  value={signupForm.data.name}
                  onChange={(e) => signupForm.setData("name", e.target.value)}
                  error={signupForm.errors.name}
                />
                <FieldInput
                  id="va-signup-email"
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  value={signupForm.data.email}
                  onChange={(e) => signupForm.setData("email", e.target.value)}
                  error={signupForm.errors.email}
                />
                <FieldInput
                  id="va-signup-password"
                  label="Password"
                  type={showSignupPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={signupForm.data.password}
                  onChange={(e) => signupForm.setData("password", e.target.value)}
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
                  id="va-signup-password-confirm"
                  label="Confirm password"
                  type={showSignupPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={signupForm.data.password_confirmation}
                  onChange={(e) => signupForm.setData("password_confirmation", e.target.value)}
                  error={signupForm.errors.password_confirmation}
                />
                <label className="flex items-start gap-2.5 text-[13px] text-[#0A1F1C]/60">
                  <input
                    type="checkbox"
                    checked={signupForm.data.terms}
                    onChange={(e) => signupForm.setData("terms", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25"
                  />
                  <span>
                    I agree to the{' '}
                    <a href="/terms-of-service" onClick={(e) => e.stopPropagation()} className="font-medium underline hover:text-[#0A1F1C]">Terms of Service</a>{' '}
                    and{' '}
                    <a href="/privacy-policy" onClick={(e) => e.stopPropagation()} className="font-medium underline hover:text-[#0A1F1C]">Privacy Policy</a>.
                  </span>
                </label>
                {signupForm.errors.terms && (
                  <p className="text-[12.5px] font-medium text-[#B3401F]">{signupForm.errors.terms}</p>
                )}
              </div>
              <button
                type="submit"
                disabled={signupForm.processing}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: ACCENT }}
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
                <button type="button" onClick={() => setStep("login")} className="font-semibold" style={{ color: ACCENT }}>
                  Sign in
                </button>
              </p>
            </form>
          )}

          {/* ── STEP: PAYMENT ── */}
          {step === "payment" && selection && (
            <div className="mt-6">
              {authedUser && (
                <p className="mb-4 text-[13px] text-[#0A1F1C]/55">
                  Signed in as{" "}
                  <span className="font-semibold text-[#0A1F1C]/75">{authedUser.name || authedUser.email}</span>
                </p>
              )}

              <div className="rounded-2xl border border-[#0A1F1C]/8 bg-[#FAFAF8] p-4">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#0A1F1C]/50">{isPackage ? "Package" : "Service"}</span>
                  <span className="font-semibold text-[#0A1F1C]">{selection.item.name}</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-[#0A1F1C]/8 pt-2.5 text-[14px]">
                  <span className="font-semibold text-[#0A1F1C]/70">Amount due</span>
                  <span className="font-serif text-lg font-bold" style={{ color: ACCENT }}>
                    {formatNaira(price)}
                  </span>
                </div>
              </div>

              {/*
                Deliberately a plain, uncontrolled HTML form — NOT Inertia's
                useForm().post(). VirtualAddressOrderController::store() /
                ServiceOrderController::store() redirect straight to
                Paystack's hosted checkout (an external domain) when
                pay_now=1. Inertia's XHR-based visits can't follow that
                cross-origin redirect; a real full-page form submit can.
              */}
              <form
                method="POST"
                action={resolveRoute(
                  isPackage ? "portal.virtual-address.store" : "portal.services.store",
                  isPackage ? "/portal/virtual-address" : "/portal/services"
                )}
              >
                <input type="hidden" name="_token" value={csrfToken()} />
                <input type="hidden" name="pay_now" value="1" />
                {isPackage ? (
                  <>
                    <input type="hidden" name="package_id" value={selection.item.id} />
                    <input type="hidden" name="mail_forwarding_enabled" value="1" />
                  </>
                ) : (
                  <input type="hidden" name="service_id" value={selection.item.id} />
                )}
                <button
                  type="submit"
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all hover:opacity-90 active:scale-95"
                  style={{ background: ACCENT }}
                >
                  <CreditCard size={15} /> Pay {formatNaira(price)} with Paystack
                </button>
              </form>

              <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#0A1F1C]/35">
                <ShieldCheck size={13} /> Secure payment · Redirects to Paystack's checkout
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}