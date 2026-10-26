/**
 * Merge an admin-edited page section over its built-in defaults.
 *
 * Website pages read their copy from `usePage().props.sections` (managed in
 * Admin > Website pages). A section may be missing, or a field may have been
 * cleared, so every field falls back to the default instead of rendering blank.
 */
export function withDefaults<T extends Record<string, unknown>>(defaults: T, override?: Record<string, unknown> | null): T {
  const out: Record<string, unknown> = { ...defaults };
  if (override && typeof override === "object" && !Array.isArray(override)) {
    for (const [key, value] of Object.entries(override)) {
      if (value === "" || value === null || value === undefined) continue;
      if (Array.isArray(value) && value.length === 0) continue;
      out[key] = value;
    }
  }
  return out as T;
}

/** Fill `{name}` placeholders in an admin-edited string, e.g. "Hello {city}". */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
}
