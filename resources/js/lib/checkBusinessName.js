import axios from "axios";

/**
 * Live CAC business-name availability check.
 *
 * Backend: POST /cac-name-search (routes/web.php), named
 * cac-name-search.store — handled by CacNameSearchController@store, which
 * calls Prembly and logs the result to cac_name_searches.
 *
 * Request body: { name, entity_type, context }
 *   context: "public" (default — the free marketing search) or "checkout"
 *   (the order wizard's name step, which isn't subject to the free limit).
 * Response (200): { succeeded: true, available, similar, name, entity_type }
 * Response (502): { succeeded: false, message } — the Prembly call itself
 * failed (network error / bad upstream response), not a "taken" result.
 * Response (403): { succeeded: false, code: "free_limit_reached", message,
 * limit, packages } — the visitor has used their free searches; surfaced as
 * a NameSearchLimitError so the UI can offer `packages` instead of an error.
 * The 200 also carries free_searches_remaining — free searches left before
 * the next paid registration resets the count (null for "checkout" searches).
 */
const ROUTE_NAME = "cac-name-search.store";
const FALLBACK_PATH = "/cac-name-search";

export class BusinessNameCheckError extends Error {}

/** Free searches used up — carries the packages to offer instead. */
export class NameSearchLimitError extends BusinessNameCheckError {
  constructor(message, { limit = 0, packages = [] } = {}) {
    super(message);
    this.name = "NameSearchLimitError";
    this.limit = limit;
    this.packages = packages;
  }
}

// Identical lookups that are still in flight share ONE request. Every lookup
// is logged server-side, costs a Prembly call and counts against the free
// search limit, so a duplicate (React StrictMode re-running the modal's mount
// effect in dev, a double-click on "Check name") must never reach the server.
// The shared request deliberately isn't tied to any one caller's AbortSignal:
// aborting only detaches that caller (see withAbort), so a StrictMode
// unmount/remount can't cancel the request the remounted modal is waiting on.
const inflight = new Map();

function abortError() {
  const err = new Error("The request was aborted");
  err.name = "AbortError";
  return err;
}

function withAbort(promise, signal) {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const onAbort = () => reject(abortError());
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export function checkBusinessNameAvailability(name, { signal, entityType, context } = {}) {
  const key = [entityType ?? "", context ?? "public", String(name).trim().toLowerCase()].join("|");

  let shared = inflight.get(key);
  if (!shared) {
    shared = requestAvailability(name, { entityType, context }).finally(() => inflight.delete(key));
    inflight.set(key, shared);
  }

  return withAbort(shared, signal);
}

async function requestAvailability(name, { entityType, context } = {}) {
  const url = typeof route === "function" ? route(ROUTE_NAME) : FALLBACK_PATH;

  try {
    const { data } = await axios.post(url, { name, entity_type: entityType, context });

    if (typeof data?.available !== "boolean") {
      throw new BusinessNameCheckError("Unexpected response shape from CAC name-search endpoint");
    }

    return data; // { available, similar, name, entity_type }
  } catch (err) {
    // Let cancellations bubble up untouched so callers can silently ignore them.
    if (axios.isCancel?.(err) || err.name === "CanceledError" || err.name === "AbortError") {
      throw err;
    }

    const body = err?.response?.data;
    if (err?.response?.status === 403 && body?.code === "free_limit_reached") {
      throw new NameSearchLimitError(body.message, { limit: body.limit, packages: body.packages });
    }

    throw new BusinessNameCheckError(
      err?.response?.data?.message || err.message || "CAC name-search request failed"
    );
  }
}