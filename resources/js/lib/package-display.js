import {
  Check, FileText, Building2, Shield, Award, LayoutGrid, Receipt, Users,
  CreditCard, BadgeCheck, Stamp, Mail, FolderOpen, Globe2, Briefcase,
  Palette, Sparkles, Monitor, BookOpen, Wallet, Headphones, Calendar,
  Plane, Megaphone, Lock, MapPin,
} from "lucide-react";

/**
 * Card accent colours. Packages don't carry their own colour in the DB
 * (it's purely presentational), so we cycle a fixed palette by position —
 * featured packages always render in the brand navy regardless of index.
 */
const ACCENTS = ["#373461", "#373461", "#B3401F", "#7B2D8B", "#1A3A5C", "#C07A16"];

export function accentForIndex(index) {
  return ACCENTS[index % ACCENTS.length];
}

/**
 * Services/features are plain strings from the DB (services.name or
 * packages.features), not {label, icon} pairs — so we match keywords to
 * pick a reasonable icon instead of storing icon choices in the database.
 */
export function iconForFeature(text) {
  const t = (text || "").toLowerCase();

  if (t.includes("trademark")) return Award;
  if (t.includes("tin") || t.includes("vat") || t.includes("tax") || t.includes("scuml")) return Receipt;
  if (t.includes("logo")) return Palette;
  if (t.includes("brand")) return Sparkles;
  if (t.includes("website") || t.includes("domain")) return Monitor;
  if (t.includes("email")) return Mail;
  if (t.includes("seal")) return Stamp;
  if (t.includes("kyc") || t.includes("folder") || t.includes("document")) return FolderOpen;
  if (t.includes("share") || t.includes("capital")) return CreditCard;
  if (t.includes("rc number") || t.includes("incorporat") || t.includes("memorandum") || t.includes("company") || t.includes("registration filing")) return Building2;
  if (t.includes("certificate")) return Award;
  if (t.includes("name") || t.includes("reservation")) return Shield;
  if (t.includes("status") || t.includes("report")) return LayoutGrid;
  if (t.includes("consult") || t.includes("support") || t.includes("advisor")) return Users;
  if (t.includes("virtual address") || t.includes("virtual office")) return Briefcase;
  if (t.includes("address") || t.includes("mail forward") || t.includes("mailroom") || t.includes("mail handling")) return MapPin;
  if (t.includes("seo") || t.includes("social") || t.includes("marketing")) return Megaphone;
  if (t.includes("bookkeep")) return BookOpen;
  if (t.includes("payroll")) return Wallet;
  if (t.includes("assistant") || t.includes("call answer")) return Headphones;
  if (t.includes("compliance") || t.includes("return")) return Calendar;
  if (t.includes("export") || t.includes("trade")) return Plane;
  if (t.includes("ndpa") || t.includes("privacy") || t.includes("data protection")) return Lock;
  if (t.includes("rc") || t.includes("badge")) return BadgeCheck;

  return Check;
}

export function billingCycleLabel(cycle) {
  switch (cycle) {
    case "one_time":
      return "one-time";
    case "monthly":
      return "billed monthly";
    case "quarterly":
      return "billed quarterly";
    case "annual":
      return "billed annually";
    default:
      return cycle ?? "";
  }
}

export function ctaForPackage(pkg) {
  return pkg.billing_cycle === "one_time" ? "Get started" : "Subscribe now";
}

export function formatNaira(amount) {
  return `₦${Number(amount ?? 0).toLocaleString()}`;
}

/**
 * Builds the "which package includes what" comparison table straight from
 * each package's attached services, grouped by service type. Replaces a
 * hand-maintained true/false matrix with something that can't drift out
 * of sync with the actual catalog.
 */
export function buildComparisonGroups(packages) {
  const groupOrder = [];
  const groups = new Map(); // typeName -> Map(serviceId -> { label, byPackageId: Set })

  packages.forEach((pkg) => {
    (pkg.services ?? []).forEach((service) => {
      const typeName = service.service_type?.name ?? "Other";

      if (!groups.has(typeName)) {
        groups.set(typeName, new Map());
        groupOrder.push(typeName);
      }

      const rows = groups.get(typeName);
      if (!rows.has(service.id)) {
        rows.set(service.id, { label: service.name, byPackageId: new Set() });
      }
      rows.get(service.id).byPackageId.add(pkg.id);
    });
  });

  return groupOrder.map((heading) => {
    const rows = groups.get(heading);
    return {
      heading,
      rows: Array.from(rows.values()).map((row) => ({
        label: row.label,
        values: packages.map((pkg) => row.byPackageId.has(pkg.id)),
      })),
    };
  });
}

/**
 * Distinct billing cycles actually present in the live package set, in a
 * sensible display order. Used to decide whether a filter toggle is even
 * worth showing (no point rendering a toggle with one option).
 */
export function distinctBillingCycles(packages) {
  const order = ["one_time", "monthly", "quarterly", "annual"];
  const present = new Set(packages.map((pkg) => pkg.billing_cycle));
  return order.filter((cycle) => present.has(cycle));
}

/**
 * Groups a flat `services` list (each with its eager-loaded
 * `service_type`) into { id, title, sortOrder, items } buckets, ordered by
 * the service type's own sort_order. Used by the services dropdown/mega
 * menu to render live categories instead of a hardcoded list.
 */
export function groupServicesByType(services) {
  const order = [];
  const groups = new Map(); // typeId -> { id, title, sortOrder, items }

  services.forEach((service) => {
    const type = service.service_type;
    const key = type?.id ?? "other";

    if (!groups.has(key)) {
      groups.set(key, {
        id: type?.slug ?? "other",
        title: type?.name ?? "Other",
        sortOrder: type?.sort_order ?? 999,
        items: [],
      });
      order.push(key);
    }

    groups.get(key).items.push(service);
  });

  return order
    .map((key) => groups.get(key))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}