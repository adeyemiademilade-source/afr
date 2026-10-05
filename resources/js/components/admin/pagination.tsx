import { Link } from "@inertiajs/react";

interface PaginationLink {
  url: string | null;
  label: string;
  active: boolean;
}

interface Paginator {
  from: number | null;
  to: number | null;
  total: number;
  last_page: number;
  links: PaginationLink[];
}

// Expects Laravel's default paginate() shape (the paginator object itself,
// e.g. the `clients` prop from ClientController@index — NOT a nested
// `clients.meta`). Has from/to/total/last_page/links at the top level.
export default function Pagination({ paginator }: { paginator?: Paginator | null }) {
  if (!paginator || paginator.last_page <= 1) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#0A1F1C]/50 md:mt-4 md:text-[13px]">
      <span>
        Showing {paginator.from}–{paginator.to} of {paginator.total}
      </span>
      <div className="flex gap-1">
        {paginator.links.map((link, i) => (
          <Link
            key={i}
            href={link.url || "#"}
            preserveScroll
            className={`rounded-lg px-2.5 py-1 md:px-3 md:py-1.5 ${
              link.active
                ? "bg-[#262444] text-white"
                : link.url
                ? "hover:bg-[#262444]/5"
                : "pointer-events-none opacity-30"
            }`}
            dangerouslySetInnerHTML={{ __html: link.label }}
          />
        ))}
      </div>
    </div>
  );
}