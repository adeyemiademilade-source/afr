import { formatMoney } from '@/lib/currency';
import { Head } from "@inertiajs/react";
import { useEffect, useMemo, useState } from "react";
import * as Icons from "lucide-react";
import { Package as PackageIcon, LucideIcon, CheckCircle2, FileText, Pencil, Search, ShoppingCart } from "lucide-react";
import CartSearchGate, {
  CartChecks,
  requiresSearch,
  serviceSearchRequirements,
  DOMAIN_ONLY_SLUG,
} from "@/components/client/cart-search-gate";
import {
  addServiceToCart,
  getCartCount,
  getCartServiceDomain,
  getCartServiceName,
  isInCart,
  onCartChange,
} from "@/lib/cart";

/**
 * Browse Services — the client portal's service catalog.
 *
 * Ordering from here goes through the cart, not the order wizard:
 *   Add to cart -> /cart -> checkout -> payment -> intake questions.
 * Payment comes BEFORE the question stage (CartController::checkout() then
 * CartController::intake()). A service that needs a business-name or
 * domain check (Service::name_search_entity_type / needs_domain_search,
 * serialized on every service) collects that check first, in
 * CartSearchGate, so name and domain are settled before payment and are
 * never asked again afterwards. Every service is added from here the same
 * way it is from its public page — both use the same session cart.
 */

/**
 * Resolves a stored icon name (services.icon, e.g. "Palette") to its
 * lucide-react component. Falls back to a generic package icon when
 * unset or when the stored name doesn't match a real export — a typo'd
 * or since-renamed icon name shouldn't break the page.
 */
function resolveIcon(name: string | null | undefined): LucideIcon {
  if (!name) return PackageIcon;
  const icon = (Icons as unknown as Record<string, LucideIcon>)[name];
  return icon ?? PackageIcon;
}

function ServiceCard({ s }: { s: any }) {
  const Icon = resolveIcon(s.icon);
  const requirements = serviceSearchRequirements(s);
  const needsSearch = requiresSearch(requirements);
  const isDomainOnly = s.slug === DOMAIN_ONLY_SLUG;

  // The domain-only service has no catalog price (it depends on the
  // extension) but IS orderable — its price comes from the domain checked
  // in the gate. Any other null-priced service is quote-only and can't be
  // carted: it goes to its public page, which hosts the quote request.
  const quoteOnly = (s.price === null || s.price === undefined) && !isDomainOnly;

  const [inCart, setInCart] = useState(false);
  const [domain, setDomain] = useState<any>(null);
  const [name, setName] = useState<any>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setInCart(isInCart(s.id));
      setDomain(getCartServiceDomain(s.id));
      setName(getCartServiceName(s.id));
    };
    sync();
    return onCartChange(sync);
  }, [s.id]);

  function add(checks: CartChecks = {}) {
    setError(null);
    setGateOpen(false);
    addServiceToCart(s.id, checks, (message: string) => setError(message));
  }

  function handleAdd() {
    if (needsSearch) {
      setGateOpen(true);
      return;
    }
    add();
  }

  const shownPrice = s.price ?? domain?.price ?? null;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
      <div>
        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
          <Icon size={18} />
        </div>
        <div className="mt-1 text-[15px] font-semibold">{s.name}</div>
        {s.description && <p className="mt-1 text-[12.5px] text-[#0A1F1C]/60">{s.description}</p>}

        {inCart && (name || domain) && (
          <div className="mt-2 space-y-0.5 text-[12px] font-medium text-[#373461]">
            {name && (
              <p className="break-words">
                Name: {name.name} {name.own ? "· yours" : "✓ available"}
              </p>
            )}
            {domain && (
              <p className="break-all">
                Domain: {domain.name} {domain.own ? "· yours" : "✓ available"}
              </p>
            )}
            <button
              type="button"
              onClick={() => setGateOpen(true)}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
            >
              <Pencil size={12} className="shrink-0" aria-hidden="true" />
              Change
            </button>
          </div>
        )}
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-3">
          {quoteOnly ? (
            <span className="text-[12.5px] font-semibold text-[#0A1F1C]/50">Quote after assessment</span>
          ) : shownPrice === null ? (
            <span className="text-[12.5px] font-semibold text-[#0A1F1C]/50">Price depends on your domain</span>
          ) : (
            <span className="text-[14px] font-semibold">{formatMoney(shownPrice)}</span>
          )}

          {quoteOnly ? (
            <a
              href={`/services/${s.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#373461]/8 px-3 py-1.5 text-[12.5px] font-semibold text-[#373461] hover:bg-[#373461] hover:text-white"
            >
              <FileText size={13} className="shrink-0" aria-hidden="true" />
              Request a quote
            </a>
          ) : inCart ? (
            <a href="/cart" className="inline-flex items-center gap-1.5 rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white">
              <CheckCircle2 size={13} /> View cart
            </a>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
            >
              <ShoppingCart size={13} /> Add to cart
            </button>
          )}
        </div>

        {needsSearch && !inCart && !quoteOnly && (
          <p className="mt-2 text-[11.5px] text-[#0A1F1C]/45">
            We'll check your {requirements.domain && requirements.nameEntityType !== null ? "business name and domain" : requirements.domain ? "domain" : "business name"} first.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-[12px] font-medium text-[#B3401F]">
            {error}
          </p>
        )}
      </div>

      {gateOpen && (
        <CartSearchGate
          title={s.name}
          requirements={requirements}
          initial={{ domain, name }}
          confirmLabel={inCart ? "Update cart" : "Add to cart"}
          onConfirm={add}
          onClose={() => setGateOpen(false)}
        />
      )}
    </div>
  );
}

export default function Browse({ services, filters }: { services: any[]; filters?: { search?: string } }) {
  const [cartCount, setCartCount] = useState(0);
  // The server sends every active service (no pagination), so the search
  // box filters the whole catalog in the browser, instantly.
  const [search, setSearch] = useState(filters?.search ?? "");

  useEffect(() => {
    const sync = () => setCartCount(getCartCount());
    sync();
    return onCartChange(sync);
  }, []);

  // Matches the search against a service's name, description and
  // service type, so "domain" or "branding" finds the whole group.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;
    return services.filter((s: any) =>
      [s.name, s.description, s.service_type?.name].some((v) => typeof v === "string" && v.toLowerCase().includes(q)),
    );
  }, [services, search]);

  // Groups the matching services by ServiceType (s.service_type?.name,
  // same relation-object shape used in order-wizard.tsx's catalog step).
  const groups = new Map<string, any[]>();
  filtered.forEach((s: any) => {
    const typeName = s.service_type?.name || "Other";
    if (!groups.has(typeName)) groups.set(typeName, []);
    groups.get(typeName)!.push(s);
  });
  const groupedServices = Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));

  return (
    <>
      <Head title="Browse Services" />

      <div className="mb-3 md:mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Browse Services</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Add the services you need to your cart, check out and pay — we'll ask the rest of the questions right after.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#0A1F1C]/40"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search all services…"
              aria-label="Search all services"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 md:max-w-xs text-[12.5px] md:px-3.5 md:py-2 md:text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
            />
          </div>
          <a
            href="/cart"
            className="relative inline-flex items-center gap-2 rounded-xl border border-[#373461]/25 bg-white px-3.5 py-2 text-[13px] font-semibold text-[#373461] hover:bg-[#373461] hover:text-white"
          >
            <ShoppingCart size={15} /> Cart
            {cartCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#C9A227] px-1.5 text-[11px] font-bold text-[#18172b]">
                {cartCount}
              </span>
            )}
          </a>
        </div>
      </div>

      {groupedServices.map(([typeName, items]) => (
        <div key={typeName} className="mb-6">
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-wide text-[#0A1F1C]/40">{typeName}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((s) => (
              <ServiceCard key={s.id} s={s} />
            ))}
          </div>
        </div>
      ))}
      {filtered.length === 0 && (
        <p className="py-10 text-center text-[13px] text-[#0A1F1C]/40">No services found.</p>
      )}
    </>
  );
}

Browse.layout = {
  breadcrumbs: [
    { title: "Services", href: "/portal/services" },
  ],
};
