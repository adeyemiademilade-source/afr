import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link } from '@inertiajs/react';
import { Loader2, Search } from 'lucide-react';

interface SearchItem {
    title: string;
    subtitle: string;
    url: string;
}

interface SearchGroup {
    label: string;
    items: SearchItem[];
}

// Backs the "Search clients, engagements, IDs…" box mounted in
// AppSidebarHeader for every role. Hits GET /search (SearchController),
// which branches per role server-side, so this component doesn't need
// to know anything about who's allowed to see what — it just renders
// whatever groups come back.
export function GlobalSearch() {
    const [query, setQuery] = useState('');
    const [groups, setGroups] = useState<SearchGroup[]>([]);
    const [loading, setLoading] = useState(false);
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();
    // Guards against an earlier, slower request overwriting a later one's
    // results if responses arrive out of order.
    const requestIdRef = useRef(0);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        clearTimeout(debounceRef.current);

        const term = query.trim();
        if (term.length < 2) {
            setGroups([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        const requestId = ++requestIdRef.current;

        debounceRef.current = setTimeout(async () => {
            try {
                const { data } = await axios.get('/search', { params: { q: term } });
                if (requestId === requestIdRef.current) {
                    setGroups(data.groups ?? []);
                }
            } catch {
                if (requestId === requestIdRef.current) {
                    setGroups([]);
                }
            } finally {
                if (requestId === requestIdRef.current) {
                    setLoading(false);
                }
            }
        }, 300);

        return () => clearTimeout(debounceRef.current);
    }, [query]);

    const term = query.trim();
    const hasResults = groups.some((group) => group.items.length > 0);
    const showDropdown = open && term.length >= 2;

    return (
        <div ref={containerRef} className="relative w-full flex-1 max-w-lg ml-4 hidden md:block">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30" />
            <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setOpen(true)}
                onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                        setOpen(false);
                        (e.target as HTMLInputElement).blur();
                    }
                }}
                placeholder="Search clients, engagements, IDs…"
                className="w-full rounded-xl border border-[#0A1F1C]/10 bg-[#F7F9F8] py-2 pl-9 pr-8 text-[13px] outline-none focus:border-[#373461]/40 focus:bg-white transition-colors"
            />
            {loading && (
                <Loader2 size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[#0A1F1C]/30" />
            )}

            {showDropdown && (
                <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-xl border border-[#0A1F1C]/10 bg-white shadow-lg">
                    {!loading && !hasResults && (
                        <div className="px-4 py-6 text-center text-[13px] text-[#0A1F1C]/40">
                            No results for "{term}"
                        </div>
                    )}
                    {groups.map(
                        (group) =>
                            group.items.length > 0 && (
                                <div key={group.label} className="py-2 first:pt-2 last:pb-2">
                                    <div className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/35">
                                        {group.label}
                                    </div>
                                    {group.items.map((item, index) => (
                                        <Link
                                            key={`${group.label}-${index}`}
                                            href={item.url}
                                            onClick={() => setOpen(false)}
                                            className="flex flex-col px-4 py-2 hover:bg-[#0A1F1C]/[0.03] transition-colors"
                                        >
                                            <span className="truncate text-[13.5px] font-medium text-[#0A1F1C]">{item.title}</span>
                                            {item.subtitle && (
                                                <span className="truncate text-[11.5px] text-[#0A1F1C]/40">{item.subtitle}</span>
                                            )}
                                        </Link>
                                    ))}
                                </div>
                            ),
                    )}
                </div>
            )}
        </div>
    );
}
