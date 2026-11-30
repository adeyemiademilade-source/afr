import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NavCounts } from '@/components/attention';
import { Button } from '@/components/ui/button';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import type { NavItem } from '@/types';

/**
 * Secondary ("aside") navigation shared by the admin module layout and the
 * settings layout (which every portal renders).
 *
 * - below `lg`: a single-row tab strip that sticks to the bottom of the scroll
 *   area (a thumb-reach bottom bar, like a mobile tab bar). It scrolls horizontally (swipe, or the edge arrows for mouse users)
 *   with fade + arrow cues whenever more tabs are off-screen, and the active
 *   tab is centred when the route changes.
 * - `lg` and up: the original fixed-width vertical list, which scrolls
 *   vertically if it ever outgrows the viewport.
 */
export function SecondaryNav({
    items,
    label,
    className,
}: {
    items: NavItem[];
    label: string;
    className?: string;
}) {
    const { isCurrentOrParentUrl, currentUrl } = useCurrentUrl();
    const navRef = useRef<HTMLElement | null>(null);
    const activeRef = useRef<HTMLAnchorElement | null>(null);
    const [edges, setEdges] = useState({ start: false, end: false });

    const updateEdges = useCallback(() => {
        const el = navRef.current;

        if (!el) {
            return;
        }

        const start = el.scrollLeft > 4;
        const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;

        setEdges((prev) =>
            prev.start === start && prev.end === end ? prev : { start, end },
        );
    }, []);

    // Track whether there is more to scroll to on either side.
    useEffect(() => {
        const el = navRef.current;

        if (!el) {
            return;
        }

        updateEdges();
        el.addEventListener('scroll', updateEdges, { passive: true });
        const observer =
            typeof ResizeObserver === 'undefined'
                ? null
                : new ResizeObserver(updateEdges);
        observer?.observe(el);

        return () => {
            el.removeEventListener('scroll', updateEdges);
            observer?.disconnect();
        };
    }, [items.length, updateEdges]);

    // Centre the active tab when the route changes. Keyed on the URL (not run
    // every render) so it never fights the user's own swiping, and scrolls the
    // strip itself rather than the page.
    useEffect(() => {
        const nav = navRef.current;
        const active = activeRef.current;

        if (!nav || !active) {
            return;
        }

        nav.scrollTo({
            left: active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2,
        });
    }, [currentUrl]);

    if (items.length === 0) {
        return null;
    }

    const scrollByPage = (direction: 1 | -1) =>
        navRef.current?.scrollBy({
            left: direction * Math.max(160, navRef.current.clientWidth * 0.6),
            behavior: 'smooth',
        });

    const fade = 'pointer-events-none absolute inset-y-0 z-10 w-10 lg:hidden';
    const arrow =
        'absolute top-1/2 z-20 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm lg:hidden';

    return (
        <aside
            className={cn(
                // mobile: sticky bottom bar with a top hairline
                'sticky bottom-0 z-10 -mx-4 mt-4 border-t bg-background px-4 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]',
                // desktop: original vertical sidebar
                'lg:static lg:z-auto lg:mx-0 lg:mt-0 lg:max-h-[calc(100svh-8rem)] lg:w-48 lg:shrink-0 lg:self-start lg:overflow-y-auto lg:border-t-0 lg:bg-transparent lg:p-0',
                className,
            )}
        >
            {edges.start && (
                <>
                    <div
                        aria-hidden
                        className={cn(
                            fade,
                            'left-0 bg-gradient-to-r from-background to-transparent',
                        )}
                    />
                    <button
                        type="button"
                        aria-label="Scroll menu left"
                        onClick={() => scrollByPage(-1)}
                        className={cn(arrow, 'left-1')}
                    >
                        <ChevronLeft className="size-4" />
                    </button>
                </>
            )}

            <nav
                ref={navRef}
                aria-label={label}
                className={cn(
                    'relative flex snap-x gap-1 overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                    'lg:snap-none lg:flex-col lg:gap-0 lg:space-y-1 lg:overflow-visible',
                )}
            >
                {items.map((item, index) => {
                    const active = isCurrentOrParentUrl(item.href);

                    return (
                        <Button
                            key={`${toUrl(item.href)}-${index}`}
                            size="sm"
                            variant="ghost"
                            asChild
                            className={cn(
                                // 36px tall touch target, smaller type, no wrapping on the strip
                                'h-9 shrink-0 snap-start justify-start whitespace-nowrap px-2.5 text-[12.5px]',
                                'lg:h-8 lg:w-full lg:shrink lg:px-3 lg:text-sm',
                                { 'bg-muted': active },
                            )}
                        >
                            <Link
                                href={item.href}
                                ref={active ? activeRef : undefined}
                                aria-current={active ? 'page' : undefined}
                            >
                                {item.icon && (
                                    <item.icon className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                                )}
                                <span>{item.title}</span>
                                <NavCounts href={item.href} />
                            </Link>
                        </Button>
                    );
                })}
            </nav>

            {edges.end && (
                <>
                    <div
                        aria-hidden
                        className={cn(
                            fade,
                            'right-0 bg-gradient-to-l from-background to-transparent',
                        )}
                    />
                    <button
                        type="button"
                        aria-label="Scroll menu right"
                        onClick={() => scrollByPage(1)}
                        className={cn(arrow, 'right-1')}
                    >
                        <ChevronRight className="size-4" />
                    </button>
                </>
            )}
        </aside>
    );
}
