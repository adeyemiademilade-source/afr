import { Link, usePage } from '@inertiajs/react';
import { UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProfileCompletion } from '@/types';

/**
 * "Your profile is X% complete" strip shown across the client portal until
 * every profile field is filled in. The numbers come from the shared
 * `profileCompletion` prop (App\Support\ProfileCompletion). It hides itself
 * at 100% and on the profile settings page, where the same progress is
 * already shown next to the form. The X hides it for the rest of the
 * browser session (sessionStorage), so it comes back on the next visit.
 *
 * Vendors and advisors are skipped: their dashboards already carry their own
 * "complete your profile so admin can verify you" prompt for the
 * vendor/advisor profile, so showing this one as well put two near-identical
 * banners on their first login.
 */
const ROLES_WITH_OWN_PROFILE_PROMPT = ['vendor', 'agent'];

const DISMISS_KEY = 'profile-completion-banner-dismissed';

export function ProfileCompletionBanner() {
    const { props, url } = usePage<{
        profileCompletion?: ProfileCompletion | null;
        auth?: { user?: { role?: string } | null };
    }>();
    const completion = props.profileCompletion;
    const role = props.auth?.user?.role ?? '';
    const [dismissed, setDismissed] = useState(false);

    // Read after mount so server and client render the same first paint.
    useEffect(() => {
        try {
            setDismissed(sessionStorage.getItem(DISMISS_KEY) === '1');
        } catch {
            // Storage blocked — the banner just can't be remembered as dismissed.
        }
    }, []);

    const dismiss = () => {
        setDismissed(true);
        try {
            sessionStorage.setItem(DISMISS_KEY, '1');
        } catch {
            // Hidden for this page view only.
        }
    };

    if (ROLES_WITH_OWN_PROFILE_PROMPT.includes(role)) {
        return null;
    }

    if (!completion || completion.percent >= 100 || dismissed) {
        return null;
    }

    if (url.split('?')[0].startsWith('/settings/profile')) {
        return null;
    }

    const next = completion.missing.slice(0, 3).map((m) => m.label.toLowerCase());
    const more = completion.missing.length - next.length;

    return (
        <div
            role="status"
            className="mx-6 mt-4 flex flex-col gap-3 rounded-xl border border-[#373461]/15 bg-[#373461]/[0.07] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
            <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3 text-[13px] font-semibold text-[#373461]">
                    <span className="inline-flex items-center gap-1.5">
                        <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Your profile is {completion.percent}% complete
                    </span>
                    <span className="sm:hidden">{completion.percent}%</span>
                </div>
                <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-[#373461]/15"
                    role="progressbar"
                    aria-valuenow={completion.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Profile completion"
                >
                    <div
                        className="h-full rounded-full bg-[#373461] transition-all"
                        style={{ width: `${completion.percent}%` }}
                    />
                </div>
                <p className="mt-1.5 text-[12px] text-[#0A1F1C]/60">
                    Still missing: {next.join(', ')}
                    {more > 0 ? ` and ${more} more` : ''}.
                </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <Link
                    href="/settings/profile"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#373461] px-3.5 py-2 text-[13px] font-semibold text-white hover:opacity-90"
                >
                    Complete profile
                </Link>
                <button
                    type="button"
                    onClick={dismiss}
                    aria-label="Dismiss profile completion reminder"
                    title="Hide for this session"
                    className="rounded-md p-1.5 text-[#373461]/60 hover:bg-[#373461]/10 hover:text-[#373461]"
                >
                    <X className="h-4 w-4" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}
