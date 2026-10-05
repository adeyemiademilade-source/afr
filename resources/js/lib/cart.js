/**
 * Public cart — stored in the Laravel SESSION (App\Support\SessionCart),
 * not the browser. Added to from any service's or package's "Add to
 * cart" button (service-detail.tsx, services.tsx, packages.tsx); guests
 * can add freely with no login, and checkout is the one step that needs
 * an account (CartController::checkout(), which builds the order from
 * the session cart — never from anything posted by the browser).
 *
 * Shape: { services: [{ service_id, qty, domain?, name_search? }], package_id: number|null,
 * domain: {...}|null, name_search: {...}|null }.
 *
 * NAME / DOMAIN CHECKS — a service or package that needs a CAC business-
 * name check or a domain-availability check can only be added together
 * with that check ({ name, search_id, own }; see SessionCart's doc comment
 * and components/client/cart-search-gate.tsx, which collects it). The
 * server refuses the item otherwise; the add functions below accept an
 * `onError(message)` callback so a refusal can be shown.
 * A cart holds at most ONE package: CartController::checkout() turns the
 * whole cart into a single Engagement, and Engagement has exactly one
 * nullable package_id column — no schema support for "two packages, one
 * payment". Adding a second package replaces the first; loose a-la-carte
 * services can sit alongside that one package.
 *
 * HOW IT WORKS — this module keeps a small in-memory copy of the cart so
 * the synchronous helpers below (isInCart(), getCartCount(), …) and
 * onCartChange() behave exactly as they did when the cart lived in
 * localStorage. The server is the source of truth:
 *   - the copy is hydrated from the `cart` prop HandleInertiaRequests
 *     shares on every page (initial load + every Inertia navigation);
 *   - mutations update the copy immediately (so buttons flip at once),
 *     then call the session endpoints in CartSessionController and adopt
 *     the cart the server returns. If a request fails, the cart is
 *     re-fetched so the UI never stays out of sync.
 *
 * Only ids are ever stored, never a name/price — cart.tsx resolves those
 * live against the shared `services`/`packages` props, so a cart can't
 * show a stale price, and an item that has since gone inactive just
 * drops out of the list.
 *
 * MIGRATION — earlier versions kept the cart in localStorage under
 * "das_formation_cart". The first time this module hydrates, any such
 * cart is sent to the server once (POST /cart/import) and the local copy
 * deleted, so nobody loses items in the switch.
 */

import { router } from "@inertiajs/react";

const UPDATED_EVENT = "cart:updated";
const LEGACY_STORAGE_KEY = "das_formation_cart";

let state = { services: [], package_id: null, domain: null, name_search: null };

function normaliseCheck(check) {
  return check?.name ? { name: check.name, search_id: check.search_id ?? null, own: Boolean(check.own) } : null;
}

function normalise(cart) {
  return {
    services: Array.isArray(cart?.services) ? cart.services : [],
    package_id: Number.isInteger(cart?.package_id) ? cart.package_id : null,
    // { name, search_id, own } — the domain / business name already checked
    // for the cart's package (see addPackageToCart()); null when none.
    domain: normaliseCheck(cart?.domain),
    name_search: normaliseCheck(cart?.name_search),
  };
}

function setState(cart) {
  const next = normalise(cart);
  if (JSON.stringify(next) === JSON.stringify(state)) return;
  state = next;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(UPDATED_EVENT));
}

function xsrfToken() {
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
}

/**
 * Calls a session-cart endpoint and adopts the cart it returns; on any
 * failure, re-syncs from the server. Resolves to null on success, or to
 * the server's message when it refused (e.g. a required name/domain check
 * was missing) so callers can show it.
 */
async function request(method, url, body) {
  try {
    const res = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-XSRF-TOKEN": xsrfToken(),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let message = null;
      try {
        message = (await res.json())?.message ?? null;
      } catch {
        /* non-JSON error body */
      }
      const error = new Error(message || String(res.status));
      error.userMessage = message;
      throw error;
    }
    setState((await res.json()).cart);
    return null;
  } catch (error) {
    if (method !== "GET") request("GET", "/cart/session");
    return error?.userMessage || (method === "GET" ? null : "We couldn't update your cart. Please try again.");
  }
}

/** Adopt a cart from the server (called with the shared `cart` prop). Also runs the one-time localStorage import. */
export function hydrateCart(cart) {
  if (!cart) return;
  setState(cart);
  importLegacyLocalCart();
}

function importLegacyLocalCart() {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return;
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);

    const parsed = JSON.parse(raw);
    const legacyServices = Array.isArray(parsed) ? parsed : parsed?.services;
    const service_ids = (legacyServices || []).map((i) => i.service_id).filter(Number.isInteger);
    const package_id = Number.isInteger(parsed?.package_id) ? parsed.package_id : null;
    if (service_ids.length || package_id) request("POST", "/cart/import", { service_ids, package_id });
  } catch {
    /* unreadable legacy cart — nothing to import */
  }
}

/** The very first page's props aren't delivered through a navigation event, so read them straight from the DOM. */
function initialPageProps() {
  try {
    const script = document.querySelector('script[data-page="app"][type="application/json"]');
    if (script) return JSON.parse(script.textContent).props;
    const el = document.getElementById("app");
    if (el?.dataset.page) return JSON.parse(el.dataset.page).props;
  } catch {
    /* fall through */
  }
  return null;
}

if (typeof window !== "undefined") {
  hydrateCart(initialPageProps()?.cart);
  router.on("navigate", (event) => hydrateCart(event.detail.page.props.cart));
}

/** [{ service_id, qty }] — qty is always 1 (a-la-carte services, not stocked goods), kept for a normal cart shape. Doesn't include the package — see getCartPackageId(). */
export function getCartItems() {
  return state.services;
}

/** The already-checked domain carried with the cart's package, or null. */
export function getCartDomain() {
  return state.domain;
}

/** The already-checked business name carried with the cart's package, or null. */
export function getCartPackageName() {
  return state.name_search;
}

/** The single package in the cart, or null. */
export function getCartPackageId() {
  return state.package_id;
}

export function getCartCount() {
  return state.services.reduce((sum, item) => sum + (item.qty || 1), 0) + (state.package_id ? 1 : 0);
}

export function isInCart(serviceId) {
  return state.services.some((item) => item.service_id === serviceId);
}

export function isPackageInCart(packageId) {
  return state.package_id === packageId;
}

/**
 * Adds a service. `checks` carries the name/domain check(s) the service
 * needs (see the file doc comment):
 *   { domain: { name, search_id, price?, own? }, name: { name, search_id, own? } }
 * Both keys are optional — a service with no requirement passes nothing.
 * Adding again with a check replaces the one it carried. `onError(message)`
 * is called if the server refuses (e.g. a required check was missing); the
 * optimistic entry is rolled back by the re-sync request() performs.
 */
export function addServiceToCart(serviceId, checks = {}, onError) {
  const domain = checks?.domain?.name
    ? { name: checks.domain.name, search_id: checks.domain.search_id ?? null, price: checks.domain.price ?? null, own: Boolean(checks.domain.own) }
    : null;
  const name = checks?.name?.name
    ? { name: checks.name.name, search_id: checks.name.search_id ?? null, own: Boolean(checks.name.own) }
    : null;
  const exists = isInCart(serviceId);

  if (!exists || domain || name) {
    const entry = { service_id: serviceId, qty: 1, ...(domain ? { domain } : {}), ...(name ? { name_search: name } : {}) };
    setState({
      ...state,
      services: exists
        ? state.services.map((item) => (item.service_id === serviceId ? { ...item, ...entry } : item))
        : [...state.services, entry],
    });
    request("POST", "/cart/services", {
      service_id: serviceId,
      domain: domain?.name || undefined,
      domain_search_id: domain?.search_id || undefined,
      has_own_domain: domain?.own || undefined,
      name: name?.name || undefined,
      name_search_id: name?.search_id || undefined,
      has_own_name: name?.own || undefined,
    }).then((message) => {
      if (message && typeof onError === "function") onError(message);
    });
  }
  return state.services;
}

/**
 * Back-compat wrapper: pass `domain` ({ name, search_id, price? }) to carry
 * the domain a visitor already availability-checked for the standalone
 * domain service. Prefer addServiceToCart() for anything that may also need
 * a business-name check.
 */
export function addToCart(serviceId, domain = null, onError) {
  return addServiceToCart(serviceId, domain ? { domain } : {}, onError);
}

/** The domain carried by a cart service (the standalone domain service), or null. */
export function getCartServiceDomain(serviceId) {
  return state.services.find((item) => item.service_id === serviceId)?.domain ?? null;
}

/** The business-name check carried by a cart service, or null. */
export function getCartServiceName(serviceId) {
  return state.services.find((item) => item.service_id === serviceId)?.name_search ?? null;
}

/**
 * Replaces any package already in the cart — see the file doc comment.
 * `domain` / `name` ({ name, search_id, own? }) are the domain and business-
 * name checks the package needs (Package::needs_domain_search /
 * name_search_entity_type) — the server refuses a package that needs one
 * without it, re-verifies the search ids, and checkout saves them on the
 * order so nothing is asked again after payment.
 */
export function addPackageToCart(packageId, domain = null, name = null, onError) {
  setState({ ...state, package_id: packageId, domain: normaliseCheck(domain), name_search: normaliseCheck(name) });
  request("PUT", "/cart/package", {
    package_id: packageId,
    domain: domain?.name || undefined,
    domain_search_id: domain?.search_id || undefined,
    has_own_domain: domain?.own || undefined,
    name: name?.name || undefined,
    name_search_id: name?.search_id || undefined,
    has_own_name: name?.own || undefined,
  }).then((message) => {
    if (message && typeof onError === "function") onError(message);
  });
  return state;
}

export function removeFromCart(serviceId) {
  setState({ ...state, services: state.services.filter((item) => item.service_id !== serviceId) });
  request("DELETE", `/cart/services/${serviceId}`);
  return state.services;
}

export function removePackageFromCart() {
  setState({ ...state, package_id: null, domain: null, name_search: null });
  request("DELETE", "/cart/package");
  return state;
}

/** Empties the whole cart (services and package) on the server and here. */
export function clearCart() {
  setState({ services: [], package_id: null, domain: null, name_search: null });
  request("DELETE", "/cart");
}

/** Subscribe to cart changes. Returns an unsubscribe function. */
export function onCartChange(callback) {
  window.addEventListener(UPDATED_EVENT, callback);
  return () => window.removeEventListener(UPDATED_EVENT, callback);
}