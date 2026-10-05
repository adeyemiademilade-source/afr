import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';

/**
 * Mounted once in AppSidebarLayout (see that file's own comment — it
 * wraps every admin/*, client/*, and settings/* page), so this is the
 * one place a "something is happening" signal reaches the whole app
 * without each page wiring up its own.
 *
 * Inertia's built-in `progress` option (see app.tsx) already draws a
 * thin bar at the very top of the *browser window* on slow visits, but
 * it's easy to miss and says nothing about the content area itself,
 * which otherwise just sits showing the old page — indistinguishable
 * from the click not having registered at all. This adds a second,
 * more obvious signal scoped to the content pane: a slim progress bar
 * right under the header, plus a light skeleton over the old content
 * once a visit is running long enough that the delay is worth naming.
 *
 * Two-stage delay, both intentional:
 *  - The bar appears after `BAR_DELAY_MS` — long enough that a normal,
 *    fast navigation never flashes it, short enough that a genuinely
 *    slow one (the previous, un-deferred admin dashboard being the
 *    motivating case) shows *something* almost immediately.
 *  - The skeleton only appears after `SKELETON_DELAY_MS` — reserved
 *    for visits slow enough that a static bar alone starts to feel
 *    like nothing is happening.
 */
const BAR_DELAY_MS = 100;
const SKELETON_DELAY_MS = 600;

export function NavigationOverlay() {
    const [showBar, setShowBar] = useState(false);
    const [showSkeleton, setShowSkeleton] = useState(false);
    const barTimer = useRef<ReturnType<typeof setTimeout>>();
    const skeletonTimer = useRef<ReturnType<typeof setTimeout>>();

    useEffect(() => {
        function clearTimers() {
            clearTimeout(barTimer.current);
            clearTimeout(skeletonTimer.current);
        }

        // Covers both full page visits (router.visit / <Link>) and the
        // background requests Inertia::defer() props trigger — a
        // deferred fetch also fires 'start'/'finish', which would flash
        // this on every dashboard-style page even after the initial
        // load. Only full visits (a real navigation, not a same-page
        // prop fetch) should dim the content, so those are ignored here.
        //
        // Prefetch visits are ignored too. Several nav links here use
        // <Link prefetch> (client-sidebar, app-header, app-sidebar,
        // nav-main, user-menu-content), which defaults to prefetching
        // on hover — that also fires 'start'/'finish' on the SAME
        // router instance, so without this check just hovering a link
        // (no click, no real navigation) would pop the bar and, after
        // SKELETON_DELAY_MS on a slow connection, the skeleton over
        // live content the visitor is still looking at.
        const removeStart = router.on('start', (event) => {
            const visit = event.detail.visit;
            if (visit.prefetch || (visit.only?.length ?? 0) > 0 || (visit.except?.length ?? 0) > 0) {
                return;
            }

            clearTimers();
            barTimer.current = setTimeout(() => setShowBar(true), BAR_DELAY_MS);
            skeletonTimer.current = setTimeout(() => setShowSkeleton(true), SKELETON_DELAY_MS);
        });

        const removeFinish = router.on('finish', (event) => {
            // Same reasoning as 'start': a hover-prefetch finishing (e.g.
            // hovering a different link while a real navigation is still
            // in flight) must not clear the bar/skeleton for that real
            // navigation.
            if (event.detail.visit.prefetch) {
                return;
            }

            clearTimers();
            setShowBar(false);
            setShowSkeleton(false);
        });

        return () => {
            clearTimers();
            removeStart();
            removeFinish();
        };
    }, []);

    return (
        <>
            {showBar && (
                <div className="pointer-events-none absolute inset-x-0 top-0 z-40 h-0.5 overflow-hidden">
                    <div className="h-full w-1/3 animate-[nav-progress_1.1s_ease-in-out_infinite] bg-[#373461]" />
                </div>
            )}

            {showSkeleton && (
                <div
                    role="status"
                    aria-live="polite"
                    aria-label="Loading page"
                    className="pointer-events-none absolute inset-0 z-30 animate-pulse bg-white/70 px-6 py-6"
                >
                    <div className="mb-5 h-5 w-48 rounded bg-[#0A1F1C]/8" />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-20 rounded-2xl bg-[#0A1F1C]/6" />
                        ))}
                    </div>
                    <div className="mt-4 h-40 rounded-2xl bg-[#0A1F1C]/6" />
                </div>
            )}
        </>
    );
}
