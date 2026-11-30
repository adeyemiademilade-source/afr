import {
  Rocket, Settings2, TrendingUp, FileText,
  Building2, ReceiptText, Copyright, Palette, Globe2,
  MapPin, Mail, Users, Calculator, Gavel, Cpu,
  Megaphone, Briefcase, Plane,
} from "lucide-react";

/**
 * DASformation — Services by business phase (START / OPERATE / GROW)
 *
 * The tree itself now lives in the database (service_phases ->
 * service_groups -> services, seeded by ServicePhaseSeeder from
 * DASformation_Services_Business_Phases.docx) and arrives on every
 * marketing page inside the shared `services` prop: each service carries
 * `service_group` (with its nested `service_phase`), see
 * PackagesPageController::activeServices().
 *
 * What stays here is presentation only, because neither table has an icon
 * column (same convention as CATEGORY_ICONS in lib/package-display.js):
 * icons looked up by slug, falling back to a default for any phase or
 * group added later in the database.
 */
export const PHASE_ICONS = {
  start: Rocket,
  operate: Settings2,
  grow: TrendingUp,
};

export const GROUP_ICONS = {
  // START
  "company-formation": Building2,
  "tax-regulatory-registration": ReceiptText,
  "intellectual-property": Copyright,
  "branding-design": Palette,
  "web-digital-infrastructure": Globe2,
  // OPERATE
  "workspace-office-solutions": MapPin,
  "mail-communication-services": Mail,
  "hr-employment": Users,
  "accounting-payroll": Calculator,
  "compliance-regulatory": Gavel,
  "post-incorporation": FileText,
  "business-technology": Cpu,
  // GROW
  "digital-marketing": Megaphone,
  "business-growth-advisory": Briefcase,
  "international-trade-export": Plane,
};

const DEFAULT_PHASE_ACCENT = "#373461";

// Shown after START / OPERATE / GROW (and any admin-made category) for
// service types that have no primary category — see buildPhases().
const FALLBACK_PHASE = {
  id: "additional-services",
  slug: "additional-services",
  name: "Additional services",
  tagline: "More ways we can help your business",
  description: "Other services offered by DASformation.",
  accent: DEFAULT_PHASE_ACCENT,
  sort_order: 9999,
  is_active: true,
};

/**
 * Turns the flat shared `services` list into
 *   [{ id, label, tagline, description, accent, icon,
 *      types: [{ id, title, icon, services: [{ id, name, slug, price }] }] }]
 * ordered by each table's sort_order (services by group_sort_order).
 * Services with no group, or whose phase/group is inactive, are skipped —
 * they stay orderable from /services, just not in the nav dropdown. The one
 * exception: a service whose TYPE has no category at all is listed under
 * "Additional services" instead of vanishing.
 * `price` is the live Service.price (null = quote-only).
 *
 * `emptyTypes` (shared `navTypes`) are active service types that sit under an
 * active primary category but have no services yet. They get an entry too, so
 * a type shows in the menu the moment it is created, and its services appear
 * under it as they are added.
 */
export function buildPhases(services = [], emptyTypes = []) {
  const phases = new Map(); // phase id -> phase
  const groups = new Map(); // "g<group id>" | "t<type id>" -> accordion entry

  function ensurePhase(phase) {
    if (!phases.has(phase.id)) {
      phases.set(phase.id, {
        id: phase.slug,
        label: phase.name,
        tagline: phase.tagline,
        description: phase.description,
        accent: phase.accent || DEFAULT_PHASE_ACCENT,
        icon: PHASE_ICONS[phase.slug] ?? FileText,
        sortOrder: phase.sort_order ?? 0,
        types: [],
      });
    }
    return phases.get(phase.id);
  }

  services.forEach((service) => {
    const group = service.service_group;
    const groupPhase = group?.service_phase;
    const type = service.service_type;
    const typePhase = type?.service_phase;

    let key;
    let phase;
    let entry;

    if (group && groupPhase && group.is_active && groupPhase.is_active) {
      // Explicit nav group (seeded from the business-phases document) wins.
      key = "g" + group.id;
      phase = groupPhase;
      entry = { id: group.slug, title: group.name, icon: GROUP_ICONS[group.slug] ?? FileText, sortOrder: group.sort_order ?? 0 };
    } else if (!group && type && typePhase && typePhase.is_active) {
      // No group: list the service under its service type, which the admin
      // placed under a primary category (Admin > Service Types). The "type-"
      // prefix keeps its key from colliding with a group that shares a slug.
      key = "t" + type.id;
      phase = typePhase;
      entry = { id: "type-" + type.slug, title: type.name, icon: GROUP_ICONS[type.slug] ?? FileText, sortOrder: 1000 + (type.sort_order ?? 0) };
    } else if (!group && type && !type.service_phase_id && !typePhase) {
      // The admin created this service type without picking a primary
      // category (the field is optional), so it has nowhere to be listed.
      // Rather than silently dropping its services from the menu, gather
      // them under a catch-all "Additional services" column. Choosing a
      // category on the type (Admin > Service Types) moves it out again.
      key = "t" + type.id;
      phase = FALLBACK_PHASE;
      entry = { id: "type-" + type.slug, title: type.name, icon: GROUP_ICONS[type.slug] ?? FileText, sortOrder: 1000 + (type.sort_order ?? 0) };
    } else {
      return;
    }

    const phaseEntry = ensurePhase(phase);

    if (!groups.has(key)) {
      const created = { ...entry, services: [] };
      groups.set(key, created);
      phaseEntry.types.push(created);
    }

    groups.get(key).services.push({
      id: service.id,
      name: service.name,
      slug: service.slug,
      price: service.price,
      order: service.group_sort_order ?? 0,
    });
  });

  emptyTypes.forEach((type) => {
    const phase = type.service_phase;
    if (!phase || !phase.is_active) return;

    const key = "t" + type.id;
    if (groups.has(key)) return;

    const created = {
      id: "type-" + type.slug,
      title: type.name,
      icon: GROUP_ICONS[type.slug] ?? FileText,
      sortOrder: 1000 + (type.sort_order ?? 0),
      services: [],
    };
    groups.set(key, created);
    ensurePhase(phase).types.push(created);
  });

  return [...phases.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((phase) => ({
      ...phase,
      types: phase.types
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((type) => ({
          ...type,
          services: type.services.sort((a, b) => a.order - b.order),
        })),
    }));
}
