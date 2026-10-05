import { Link } from '@inertiajs/react';
import { Fragment } from 'react';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function Breadcrumbs({
    breadcrumbs,
}: {
    breadcrumbs: BreadcrumbItemType[];
}) {
    if (breadcrumbs.length === 0) {
        return null;
    }

    const now = new Date();

    return (
        // min-w-0 lets this shrink inside the header's flex row; without it
        // the crumbs refuse to go below their content width and get squeezed
        // against the search/actions instead of truncating.
        <Breadcrumb className="min-w-0 flex-1 md:flex-none">
            {/* Mobile: only the current page (ancestors reappear from sm up)
                and it truncates rather than wrapping onto extra lines. */}
            <BreadcrumbList className="flex-nowrap gap-1.5 sm:gap-2.5">
                {breadcrumbs.map((item, index) => {
                    const isLast = index === breadcrumbs.length - 1;

                    return (
                        <Fragment key={index}>
                            <BreadcrumbItem
                                className={
                                    isLast
                                        ? 'min-w-0'
                                        : 'hidden shrink-0 sm:inline-flex'
                                }
                            >
                                {isLast ? (
                                    <BreadcrumbPage className="block truncate text-sm font-medium sm:font-normal">
                                        {item.title}
                                    </BreadcrumbPage>
                                ) : (
                                    <BreadcrumbLink asChild>
                                        <Link href={item.href}>
                                            {item.title}
                                        </Link>
                                    </BreadcrumbLink>
                                )}
                            </BreadcrumbItem>
                            {!isLast && (
                                <BreadcrumbSeparator className="hidden sm:block" />
                            )}
                        </Fragment>
                    );
                })}
            </BreadcrumbList>
            <p className="truncate text-[11px] text-[#0A1F1C]/35">
                <span className="md:hidden">
                    {now.toLocaleDateString('en-NG', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                    })}
                </span>
                <span className="hidden md:inline">
                    {now.toLocaleDateString('en-NG', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                    })}
                </span>
            </p>
        </Breadcrumb>
    );
}
