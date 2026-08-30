/**
 * "Continue with Google" — a plain <a> to GoogleAuthController::redirect,
 * not a form/button click handler. This has to be a real top-level
 * navigation (Google's OAuth consent screen can't be reached via fetch/
 * XHR), so every caller gets the exact same behavior a plain link gives
 * for free: works with JS disabled, respects cmd/ctrl-click, no
 * preventDefault to get wrong.
 *
 * `redirectTo` is optional and, when given, is appended as a query
 * param GoogleAuthController::redirect() stashes in the session before
 * handing off to Google — the OAuth round trip can't carry a POST body
 * the way the inline email/password forms' `redirect_to` field does, so
 * this is the same "resume where this modal/page left off" concept,
 * just plumbed through differently because the transport is different.
 */
type Props = {
  redirectTo?: string;
  label?: string;
  className?: string;
};

export default function GoogleLoginButton({ redirectTo, label = "Continue with Google", className = "" }: Props) {
  const href = redirectTo
    ? `/auth/google/redirect?redirect_to=${encodeURIComponent(redirectTo)}`
    : "/auth/google/redirect";

  return (
    <a
      href={href}
      className={
        "flex w-full items-center justify-center gap-2.5 rounded-md border border-[#0A1F1C]/15 bg-white px-4 py-3 text-xs font-semibold text-[#34325d] transition-colors hover:bg-[#0A1F1C]/[0.03] focus:outline-none focus:ring-2 focus:ring-[#66639e] focus:ring-offset-2 sm:text-sm " +
        className
      }
    >
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
        />
        <path
          fill="#34A853"
          d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
        />
        <path
          fill="#FBBC05"
          d="M3.97 10.72A5.4 5.4 0 0 1 3.69 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z"
        />
        <path
          fill="#EA4335"
          d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
        />
      </svg>
      {label}
    </a>
  );
}
