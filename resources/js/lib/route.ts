// Thin wrapper around ziggy-js's route() that always has a routes config
// to work from — and never bakes a host into the URLs it returns.
//
// Why this exists: importing `route` straight from "ziggy-js" only works in
// the browser, where it falls back to `window.Ziggy` (injected by the
// @routes Blade directive in app.blade.php). During Inertia SSR there is no
// `window`, so route() calls made while rendering (e.g. `href={route("x")}`
// in JSX) crash unless a routes config is passed in explicitly.
//
// Two rules keep URLs correct on whatever host the app is deployed to:
//
// 1. Prefer the runtime config. `window.Ziggy` is generated per request by
//    @routes, so its `url` is the live site. The static
//    resources/js/ziggy.js (rebuilt by `php artisan ziggy:generate`) is only
//    a fallback for SSR, because it has whatever APP_URL/host existed when
//    it was generated — e.g. the local dev server — baked into `url`.
//
// 2. Return relative paths by default ("/admin/pages/about/edit", not
//    "http://formation.test/admin/pages/about/edit"). Relative links can't
//    point at the wrong server, and they're identical in SSR and in the
//    browser, so hydration doesn't mismatch. Pass `true` as the third
//    argument if a full absolute URL is genuinely needed.
import { route as ziggyRoute } from "ziggy-js";
import { Ziggy } from "@/ziggy";

function runtimeConfig() {
  if (typeof window !== "undefined" && (window as any).Ziggy) {
    return (window as any).Ziggy;
  }
  return Ziggy;
}

export function route(
  name?: string,
  params?: any,
  absolute: boolean = false,
  config: any = runtimeConfig()
) {
  return ziggyRoute(name as any, params, absolute, config);
}

export default route;
