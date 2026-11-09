import { formatMoney } from '@/lib/currency';
import { Link } from '@inertiajs/react';
import { ArrowRight, Lock } from 'lucide-react';

export type PaywallPackage = {
    id: number;
    name: string;
    slug: string;
    tagline: string | null;
    price: number;
    is_featured: boolean;
};

/**
 * Shown in place of the business-name search once a visitor has used their
 * free searches (the server answers 403 `free_limit_reached` with the
 * packages that include name registration — see NameSearchQuota). Buying one
 * of them reopens the search with no limit, so that's what this points at.
 */
export default function NameSearchPaywall({
    limit,
    packages,
}: {
    limit: number;
    packages: PaywallPackage[];
}) {
    return (
        <div className="mt-5 sm:mt-6">
            <div className="flex items-start gap-3 rounded-2xl border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.02] p-4">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#373461]/10 text-[#373461]">
                    <Lock size={15} />
                </span>
                <div>
                    <p className="text-sm font-semibold text-[#0A1F1C] sm:text-[15px]">
                        You've used your {limit} free name search{limit === 1 ? '' : 'es'}
                    </p>
                    <p className="mt-1 text-xs text-[#0A1F1C]/55 sm:text-[13px]">
                        Order a package that includes business name registration and you'll get {limit} more free searches for your next name.
                    </p>
                </div>
            </div>

            {packages.length > 0 && (
                <div className="mt-3 space-y-2.5">
                    {packages.map((pkg) => (
                        <Link
                            key={pkg.id}
                            href={`/packages/${pkg.slug}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#0A1F1C]/10 bg-white px-4 py-3 transition-colors hover:border-[#373461]/40 hover:bg-[#373461]/[0.03]"
                        >
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="truncate text-sm font-semibold text-[#0A1F1C]">{pkg.name}</span>
                                    {pkg.is_featured && (
                                        <span className="shrink-0 rounded-full bg-[#373461]/10 px-2 py-0.5 text-[10px] font-semibold text-[#373461]">
                                            Popular
                                        </span>
                                    )}
                                </div>
                                {pkg.tagline && <p className="mt-0.5 truncate text-xs text-[#0A1F1C]/50">{pkg.tagline}</p>}
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                                <span className="text-sm font-semibold text-[#0A1F1C]">{formatMoney(pkg.price)}</span>
                                <ArrowRight size={14} className="text-[#373461]" />
                            </div>
                        </Link>
                    ))}
                </div>
            )}

            <Link href="/packages" className="mt-4 block text-center text-xs font-semibold text-[#373461] hover:underline sm:text-[13px]">
                Compare all packages
            </Link>
        </div>
    );
}
