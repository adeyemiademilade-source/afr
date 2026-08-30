import axios from "axios";

/**
 * Live domain-availability check (Namecheap), used by the domain-search
 * step in the order wizard (client/orders/New.tsx) for packages where
 * Package::needs_domain_search is true (currently 'branding').
 *
 * Backend: POST /portal/domain-name-search (routes/client.php), named
 * portal.domain-name-search.store — handled by
 * Client\DomainNameSearchController@store, which calls Namecheap and logs
 * the result to domain_name_searches. Authenticated-portal only, unlike
 * checkBusinessName.js's cac-name-search endpoint which is also used by
 * the public marketing page.
 *
 * Request body: { domain }
 * Response (200): { succeeded: true, id, domain, available, premium, price }
 * Response (502): { succeeded: false, message } — the Namecheap call
 * itself failed, not a "taken" result.
 */
const ROUTE_NAME = "portal.domain-name-search.store";
const FALLBACK_PATH = "/portal/domain-name-search";

export class DomainNameCheckError extends Error {}

export async function checkDomainAvailability(domain, { signal } = {}) {
  const url = typeof route === "function" ? route(ROUTE_NAME) : FALLBACK_PATH;

  try {
    const { data } = await axios.post(url, { domain }, { signal });

    if (typeof data?.available !== "boolean") {
      throw new DomainNameCheckError("Unexpected response shape from domain-search endpoint");
    }

    return data; // { id, domain, available, premium, price }
  } catch (err) {
    if (axios.isCancel?.(err) || err.name === "CanceledError" || err.name === "AbortError") {
      throw err;
    }
    throw new DomainNameCheckError(
      err?.response?.data?.message || err.message || "Domain-search request failed"
    );
  }
}
