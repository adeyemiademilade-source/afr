import axios from "axios";

/**
 * Live CAC business-name availability check.
 *
 * Backend: POST /cac-name-search (routes/web.php), named
 * cac-name-search.store — handled by CacNameSearchController@store, which
 * calls Prembly and logs the result to cac_name_searches.
 *
 * Request body: { name, entity_type }
 * Response (200): { succeeded: true, available, similar, name, entity_type }
 * Response (502): { succeeded: false, message } — the Prembly call itself
 * failed (network error / bad upstream response), not a "taken" result.
 */
const ROUTE_NAME = "cac-name-search.store";
const FALLBACK_PATH = "/cac-name-search";

export class BusinessNameCheckError extends Error {}

export async function checkBusinessNameAvailability(name, { signal, entityType } = {}) {
  const url = typeof route === "function" ? route(ROUTE_NAME) : FALLBACK_PATH;

  try {
    const { data } = await axios.post(
      url,
      { name, entity_type: entityType },
      { signal }
    );

    if (typeof data?.available !== "boolean") {
      throw new BusinessNameCheckError("Unexpected response shape from CAC name-search endpoint");
    }

    return data; // { available, similar, name, entity_type }
  } catch (err) {
    // Let cancellations bubble up untouched so callers can silently ignore them.
    if (axios.isCancel?.(err) || err.name === "CanceledError" || err.name === "AbortError") {
      throw err;
    }
    throw new BusinessNameCheckError(
      err?.response?.data?.message || err.message || "CAC name-search request failed"
    );
  }
}