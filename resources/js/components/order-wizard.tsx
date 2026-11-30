import { formatMoney } from '@/lib/currency';
import { router, useForm, usePage } from "@inertiajs/react";
import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { route } from "ziggy-js";
import * as Icons from "lucide-react";
import { Package as PackageIcon, LucideIcon, Building2, ListChecks, Palette, MapPin, Megaphone, Check, Globe, Server, Zap, Crown } from "lucide-react";
import DomainSearchField, { DomainSearchResult } from "@/components/client/domain-search-field";
import CacNameSearchField, { CacNameSearchResult } from "@/components/client/cac-name-search-field";
import { IntakeQuestionList } from "@/components/intake/intake-field";
import { IntakeProgress } from "@/components/intake/intake-progress";
import { IntakeQuestion, PrefillContext, applyPrefill, dropHiddenAnswers, missingRequired, segmentQuestions } from "@/lib/intake-questions";

/**
 * The step-by-step "what do you need / choose one / review" flow —
 * originally pages/client/orders/New.tsx's entire body, extracted
 * unchanged into its own component so it can be reused two places:
 *   1. pages/client/orders/New.tsx — the full-page portal route (server
 *      supplies packages/services/engagements/preselect as real page
 *      props, same as before this extraction).
 *   2. components/ui/order-modal.tsx — the header's "Order a service"
 *      button, which mounts this inside a modal instead of navigating
 *      to a new page. It sources packages/services from Inertia's
 *      globally-shared props (see HandleInertiaRequests::share()) and
 *      passes engagements=[] (the "attach to an in-progress
 *      registration" step is service-track-only and optional — not
 *      worth a dedicated shared-props query just for the modal path)
 *      and a blank preselect (no deep-linking from a generic header
 *      button).
 *
 * No logic below changed as part of this extraction — same steps, same
 * submit() targets (portal.business-registration.store /
 * portal.services.store), same everything. Both call sites render this
 * while already authenticated: the full-page route sits behind
 * client-portal auth middleware already; order-modal.tsx gates entry
 * behind a sign-in/sign-up step before ever mounting this, since this
 * component itself has no awareness of auth state.
 */

/**
 * Resolves a stored icon name (services.icon) to its lucide-react
 * component — same helper as Browse.tsx, duplicated rather than shared
 * since no cross-page component location was established this session.
 * Falls back to a generic package icon when unset or unmatched.
 */
function resolveIcon(name: string | null | undefined): LucideIcon {
  if (!name) return PackageIcon;
  const icon = (Icons as unknown as Record<string, LucideIcon>)[name];
  return icon ?? PackageIcon;
}

interface IntakeRequiredDocument {
  type: string;
  label: string;
  required: boolean;
}

interface DocumentEntry {
  key: string;
  type: string; // sent to the backend as-is; 'other' for client-added extras
  label: string; // display label for a required slot; blank for extras
  required: boolean;
  description: string; // free-text label the client provides for an extra; unused for required slots
  file: File | null;
  removable: boolean; // false for required slots, true for anything added via "+"
}

interface ServiceTypeInfo {
  id: number;
  name: string;
  // Only used for display now (e.g. the catalog step's group headings) —
  // no longer read for the domain/name-search decision. That used to be
  // a frontend-only heuristic keyed off this slug (see the removed
  // SERVICE_NAME_SEARCH_ENTITY_TYPES/SERVICE_DOMAIN_SEARCH_TYPE_SLUGS
  // consts), duplicating logic Package already had server-side. It's
  // now resolved server-side for services too — see CatalogItem's
  // needs_domain_search/name_search_entity_type below, backed by
  // Service::getNeedsDomainSearchAttribute()/
  // getNameSearchEntityTypeAttribute() (which fall back to
  // ServiceType::DOMAIN_SEARCH_TYPE_SLUGS/NAME_SEARCH_ENTITY_TYPES —
  // this slug's actual consumer now, just server-side).
  slug?: string;
  // Backend must expose these via ServiceType::intake_questions /
  // intake_required_documents (see ServiceType.php's accessors) — the
  // controller supplying this page's props needs to eager-load
  // service.serviceType and let it serialize with these two appended,
  // or list them explicitly in whatever resource/array shape it returns.
  // NOTE: this is the type's raw schema, before any per-service
  // override — CatalogItem's own intake_questions/intake_required_
  // documents (below) is the one to actually render; this copy is kept
  // mainly for the domain/name-search slug heuristic elsewhere in this
  // file.
  intake_questions?: IntakeQuestion[];
  intake_required_documents?: IntakeRequiredDocument[];
}

export interface CatalogItem {
  id: number;
  name: string;
  description?: string | null;
  // null only ever occurs on a-la-carte services (track === "service"),
  // never on packages — see Service::hasFixedPrice(). Means "priced
  // after assessment"; render the quote-pending copy instead of a figure.
  price: number | null;
  icon?: string | null;
  // CONFIRMED asymmetric, not a bug: Package.service_type is a plain
  // string column; Service has no such column (dropped in migration
  // 2026_07_16_023428) and instead exposes a serviceType relation,
  // which Laravel serializes under the same snake_case key "service_type"
  // as an {id, name, intake_questions, intake_required_documents} object.
  service_type?: string | ServiceTypeInfo | null;
  // Resolved server-side for BOTH tracks now — Package::$appends always
  // includes these two (Package::getNameSearchEntityTypeAttribute()/
  // getNeedsDomainSearchAttribute()), and Service::$appends does the
  // same (getNameSearchEntityTypeAttribute()/getNeedsDomainSearchAttribute(),
  // added alongside search_override — see
  // 2026_08_28_120000_add_search_override_to_services_table), each
  // falling back to their own type-level default
  // (Package::NAME_SEARCH_ENTITY_TYPES/DOMAIN_SEARCH_SERVICE_TYPES vs
  // ServiceType::NAME_SEARCH_ENTITY_TYPES/DOMAIN_SEARCH_TYPE_SLUGS) when
  // neither has an override. So every item in the catalog prop — package
  // or service — already carries these two, fully resolved.
  // name_search_entity_type is the CacNameSearchController entity_type
  // this item's CAC check runs against (null if it doesn't register a
  // name at all — e.g. a reservation/TIN-VAT package, or most services).
  // needs_domain_search is true only for the handful of items — by
  // default or by override — that need a domain-availability check
  // instead. Mutually exclusive on both sides — an item never needs both
  // (see Package::DOMAIN_SEARCH_SERVICE_TYPES's / Service::
  // getNameSearchEntityTypeAttribute()'s doc comments).
  name_search_entity_type?: string | null;
  needs_domain_search?: boolean;
  // Packages only — every service bundled into this package (see
  // Package::services(), eager-loaded id+name in OrderWizardController).
  // Undefined on services (a service doesn't bundle other services).
  // Used to list what's actually included under each package in the
  // catalog step, rather than the 'features' marketing-copy column.
  services?: { id: number; name: string }[];
  // Present on BOTH tracks now — Service::$appends AND Package::$appends
  // each always include these two (see Service.php / Package.php), so
  // every item in the catalog prop carries them, fully resolved
  // server-side:
  //   - Service: its own intake_schema override if it has one,
  //     otherwise its ServiceType's (see
  //     Service::getIntakeQuestionsAttribute()/
  //     getIntakeRequiredDocumentsAttribute() and
  //     2026_08_28_090000_add_intake_schema_to_services_table).
  //   - Package: ALWAYS its mapped ServiceType's — a package has no
  //     per-package override column the way Service does (see
  //     Package::getIntakeQuestionsAttribute()/
  //     Package::SERVICE_TYPE_SLUGS). This is deliberate: a package is
  //     already a curated, single-purpose bundle, so its one service
  //     type's shared schema is expected to fit it, unlike a
  //     ServiceType's raw (sometimes mixed) service list.
  // Read these directly off the selected item — NOT off
  // service_type.intake_questions (above), which is the type's raw
  // schema before any per-SERVICE override is applied (packages have no
  // such override to apply, so for a package the two are equal) and is
  // now only useful for the domain/name-search slug heuristic.
  intake_questions?: IntakeQuestion[];
  intake_required_documents?: IntakeRequiredDocument[];
}

interface Preselect {
  track: "package" | "service" | null;
  package_id: number | null;
  service_id: number | null;
}

interface EngagementOption {
  id: number;
  reference: string;
}

/**
 * A JSON-serializable snapshot of everything a client has entered into
 * the wizard so far — everything EXCEPT any attached File objects,
 * which can't survive being serialized (browsers don't expose a file's
 * bytes to JS in a form you can round-trip through JSON/sessionStorage).
 * Used by order-modal.tsx's guardSubmit to let a guest browse the whole
 * wizard and only gate right at the final submit: when that happens,
 * the modal captures one of these, sends the guest to sign in/up (a
 * real page navigation — see order-modal.tsx's doc comment on why),
 * and hands it back as `resumeSnapshot` once they're back, so the
 * wizard re-hydrates exactly where they left off instead of starting
 * over. `documents` keeps each slot's metadata (so required-document
 * prompts still show correctly) plus `hadFile`, which the resume logic
 * uses to route back to the questions step instead of straight to
 * "review" whenever something needs re-attaching.
 */
export interface OrderWizardSnapshot {
  track: Track | null;
  packageCategory: PackageCategory;
  step: StepKey;
  businessType: string;
  selectedId: number | null;
  answers: Record<string, string>;
  documents: Array<Omit<DocumentEntry, "file"> & { hadFile: boolean }>;
  nameSearchChoice: "own" | "search" | null;
  proposedName: string;
  proposedDomain: string;
  cacResult: CacNameSearchResult | null;
  domainResult: DomainSearchResult | null;
  notes: string;
  engagementId: string;
}

interface OrderWizardProps {
  packages: CatalogItem[];
  services: CatalogItem[];
  engagements: EngagementOption[];
  preselect: Preselect;
  /**
   * Restores a previously-captured OrderWizardSnapshot — see the type's
   * doc comment. Optional: pages/client/orders/New.tsx (the full-page
   * portal route, always already authenticated) never passes one.
   */
  resumeSnapshot?: OrderWizardSnapshot | null;
  /**
   * Called right before the final review-step submit fires, with a
   * fresh snapshot of everything entered so far. Return true to BLOCK
   * the submit — the wizard does nothing further and trusts the caller
   * to handle whatever comes next (e.g. order-modal.tsx's sign-in gate)
   * and eventually remount this component with that same snapshot as
   * `resumeSnapshot`. Return false/omit to let the submit proceed
   * normally. Optional — pages/client/orders/New.tsx doesn't pass one,
   * since that route already sits behind auth middleware.
   */
  guardSubmit?: (snapshot: OrderWizardSnapshot) => boolean;
  /** Optional note rendered just above the review step's submit button — order-modal.tsx uses this to tell a signed-out browser they'll sign in on the next step. */
  submitNotice?: ReactNode;
}

export type Track = "package" | "service";

// Which slice of the package catalog each of the intro step's
// package-track tiles routes to. "business" is the general CAC
// registration path — every Package::service_type EXCEPT the
// single-purpose ones below (so any future registration-type package,
// e.g. a plc/llp/ngo_trustee one, shows up there without this list
// needing an update). The others each route straight to one specific
// service_type — see PACKAGE_CATEGORY_SERVICE_TYPES.
type PackageCategory = "business" | "branding" | "virtual_address" | "digital_marketing" | "domain_registration";

// Package::service_type values that belong to each single-purpose
// category tile. Kept out of "business" via BUSINESS_EXCLUDED_TYPES
// below rather than duplicated as an inclusion list, so the two stay
// impossible to drift apart.
const PACKAGE_CATEGORY_SERVICE_TYPES: Record<Exclude<PackageCategory, "business">, string> = {
  branding: "branding",
  virtual_address: "virtual_address",
  digital_marketing: "digital_marketing",
  // Split out of "branding" — domain registration + standard hosting +
  // website development, its own package (PackageSeeder's PKG-007)
  // rather than bundled into the branding one. See Package::
  // DOMAIN_SEARCH_SERVICE_TYPES / EngagementController::$businessRegServiceTypes
  // on the backend — both had to learn this value too.
  domain_registration: "domain_registration",
};
const BUSINESS_EXCLUDED_TYPES = Object.values(PACKAGE_CATEGORY_SERVICE_TYPES);

// "questions" is dynamic for the service track — rendered from the
// chosen service's own resolved intake_questions (its intake_schema
// override if it has one, otherwise its ServiceType's — see
// Service::getIntakeQuestionsAttribute()) AND now also handles document
// collection (required slots from intake_required_documents, plus
// client-added extras via "+ Add another document" with a free-text
// description). This replaced the earlier "documents happen
// after redirect on the order's own page" design — that path still
// exists as a fallback (the review step tells the client they can
// still upload missing required documents there), but collection now
// happens inline as part of the same submission wherever possible.
// For the package track, "questions" is ONLY the business-type step
// below, and only applies to the "business" category — the other
// package categories go straight from "intro" to "catalog" (a single,
// already-known service_type needs no business-type question first).
//
// "name-search" — the "do you already have a business name/domain, or
// want to check availability" step. Package track: driven by the
// selected package's name_search_entity_type / needs_domain_search
// (real, backend-verified — see EngagementController::store()).
// Service track: driven by the SERVICE_* heuristic maps below (no
// backend verification — see submit()'s comment on answers.proposed_name
// / proposed_domain).
// "package-questions" — the package track's per-item intake-questions-
// and-documents step, added alongside Package::intake_questions/
// intake_required_documents (see CatalogItem's doc comment below). Kept
// as its OWN key rather than reusing "questions" for both: "questions"
// on the package track already means the hardcoded pre-catalog
// business-type step (rendered whenever selectedId is still null), and
// that step's JSX doesn't gate on selectedId — folding a post-selection
// step into the same key would either render the wrong screen or need
// every consumer of "questions" to add track/selectedId branching just
// to stay unambiguous. "package-questions" only ever renders once an
// item is selected, mirroring the service track's "questions" step,
// which the two now share the same JSX block for (see the "Step:
// questions" block below) — different keys, same render condition
// shape, same underlying data (selected.intake_questions /
// intake_required_documents on both tracks).
type StepKey = "intro" | "questions" | "catalog" | "name-search" | "package-questions" | "review";

const PROGRESS: { key: StepKey; label: string }[] = [
  { key: "intro", label: "What you need" },
  { key: "catalog", label: "Choose one" },
  { key: "review", label: "Review" },
];

// Real pricing + copy for the 'hosting_plan' intake question
// (ServiceTypeIntakeSchemaSeeder's 'domain-hosting' entry — its options
// are always exactly ["Basic", "Standard", "Business"]), rendered as
// premium tier cards in the "questions"/"package-questions" step below
// instead of a plain <select> — see that block's own comment. Matched
// at render time by exact "{tier} Hosting" name off the `services`
// prop this component already receives (no new query), the same lookup
// domain-search-block.jsx uses for its homepage pricing cards, so the
// two never disagree on a price. Cosmetic-only choice either way (see
// PKG-007's price_override comments in PackageSeeder) — picking a tier
// here records the client's stated preference, it doesn't change what a
// Domain & Hosting package order is actually billed.
const HOSTING_PLAN_META: Record<string, { fallbackTagline: string; icon: LucideIcon; badge?: string }> = {
  Basic: { fallbackTagline: "A simple site that just needs to be online.", icon: Server },
  Standard: { fallbackTagline: "For a growing business site.", icon: Zap, badge: "Most popular" },
  Business: { fallbackTagline: "Daily backups, priority support.", icon: Crown, badge: "Best value" },
};

// resolveSearchKind() used to have a service-track branch here keyed off
// two now-removed consts (SERVICE_NAME_SEARCH_ENTITY_TYPES/
// SERVICE_DOMAIN_SEARCH_TYPE_SLUGS) that duplicated Package's server-
// side logic in TS, best-effort only, with no backend equivalent. Both
// tracks now resolve identically server-side (Package::
// getNameSearchEntityTypeAttribute()/getNeedsDomainSearchAttribute() /
// Service's methods of the same name, the latter backed by
// ServiceType::NAME_SEARCH_ENTITY_TYPES/DOMAIN_SEARCH_TYPE_SLUGS as its
// type-level default, overridable per-service via search_override — see
// 2026_08_28_120000_add_search_override_to_services_table) — every item
// in the catalog prop, package or service, already carries
// name_search_entity_type/needs_domain_search fully resolved. So this is
// just one shared check now, no track param needed.
//
// Shared by the `searchKind` memo below AND chooseItem — chooseItem needs
// this synchronously (before `selected` re-renders) to decide whether the
// item just clicked routes to "name-search" or straight to "questions",
// the same way the package track already decided "name-search" vs
// "review" at click time rather than waiting for a render.
function resolveSearchKind(item: CatalogItem | null | undefined): "name" | "domain" | null {
  if (!item) return null;
  if (item.needs_domain_search) return "domain";
  if (item.name_search_entity_type) return "name";
  return null;
}

// Whether the package track's "package-questions" step is worth showing
// for this item — i.e. its resolved ServiceType actually has a schema
// set (see CatalogItem's doc comment on intake_questions/
// intake_required_documents). Most single-purpose package categories
// (reservation, tin_vat, virtual_address, digital_marketing) map to a
// ServiceType with no schema, so this keeps their flow exactly as short
// as it was before packages carried these fields at all — no empty
// "Tell us about your ___" screen with nothing to fill in. Services
// don't need this check: the service track's "questions" step already
// renders unconditionally after catalog/name-search, same as before.
function hasIntakeStep(item: CatalogItem | null | undefined): boolean {
  if (!item) return false;
  return (item.intake_questions?.length ?? 0) > 0 || (item.intake_required_documents?.length ?? 0) > 0;
}

/**
 * Builds an OrderWizardSnapshot that lands the wizard straight on
 * whatever step comes right after a successful domain-availability
 * check — used by DomainSearchBlock (welcome.tsx) to hand a homepage
 * domain search straight into the order flow via order-modal.tsx's
 * `initialSnapshot` prop, the same mechanism guardSubmit already uses
 * to resume a gated submit (see OrderWizardSnapshot's doc comment
 * above). Deliberately mirrors the "name-search" step's own Continue
 * button exactly — `track === "service" ? "questions" : hasIntakeStep(item)
 * ? "package-questions" : "review"` — so a homepage-seeded order can
 * never land on a step the wizard itself wouldn't have chosen for the
 * same item/track. `item` should be the CatalogItem the caller wants
 * pre-selected (e.g. the "Domain & Hosting" package) — this function
 * doesn't look it up itself since that means reading the shared
 * packages/services props, which callers already have via usePage().
 */
export function buildDomainSearchSnapshot(
  item: CatalogItem,
  track: Track,
  domainResult: DomainSearchResult
): OrderWizardSnapshot {
  const reqDocs = item.intake_required_documents ?? [];
  const documents = reqDocs.map((d) => ({
    key: d.type,
    type: d.type,
    label: d.label,
    required: d.required,
    description: "",
    removable: false,
    hadFile: false,
  }));

  return {
    track,
    packageCategory: "domain_registration",
    step: track === "service" ? "questions" : hasIntakeStep(item) ? "package-questions" : "review",
    businessType: "",
    selectedId: item.id,
    answers: {},
    documents,
    nameSearchChoice: "search",
    proposedName: "",
    proposedDomain: domainResult.domain,
    cacResult: null,
    domainResult,
    notes: "",
    engagementId: "",
  };
}

// Reverse lookup of PACKAGE_CATEGORY_SERVICE_TYPES — given a package's
// raw service_type string, finds which single-purpose category tile it
// belongs to, falling back to "business" for everything else (the same
// "everything not explicitly single-purpose" rule BUSINESS_EXCLUDED_TYPES
// encodes for the intro step). Only meaningful for the package track —
// a package's service_type is always a plain string (see CatalogItem's
// doc comment on the field), never the Service track's ServiceTypeInfo
// object.
function resolvePackageCategory(item: CatalogItem): PackageCategory {
  const serviceType = typeof item.service_type === "string" ? item.service_type : null;
  const match = (Object.entries(PACKAGE_CATEGORY_SERVICE_TYPES) as [Exclude<PackageCategory, "business">, string][])
    .find(([, value]) => value === serviceType);
  return match ? match[0] : "business";
}

/**
 * Builds an OrderWizardSnapshot that lands the wizard straight on
 * whatever step comes right after a package is chosen in the catalog
 * step — used by a package's "Get started" CTA outside the wizard (the
 * homepage teaser and /packages page cards) so clicking it skips
 * straight past "intro"/"catalog" into name-search, package-questions,
 * or review, exactly as if the client had picked this package from the
 * catalog step themselves. Mirrors resolveInitialStep()'s package
 * branch (and chooseItem()'s own step decision) exactly — `needsSearch
 * ? "name-search" : hasIntakeStep(item) ? "package-questions" :
 * "review"` — so a pre-selected package can never land on a step the
 * wizard itself wouldn't have chosen for the same item. Unlike
 * buildDomainSearchSnapshot above, no search has run yet at this point,
 * so nameSearchChoice/proposedDomain/domainResult all start blank —
 * this is a fresh catalog pick, not a completed one.
 */
export function buildPackageSnapshot(item: CatalogItem): OrderWizardSnapshot {
  const reqDocs = item.intake_required_documents ?? [];
  const documents = reqDocs.map((d) => ({
    key: d.type,
    type: d.type,
    label: d.label,
    required: d.required,
    description: "",
    removable: false,
    hadFile: false,
  }));

  const needsSearch = item.needs_domain_search || !!item.name_search_entity_type;

  return {
    track: "package",
    packageCategory: resolvePackageCategory(item),
    step: needsSearch ? "name-search" : hasIntakeStep(item) ? "package-questions" : "review",
    businessType: "",
    selectedId: item.id,
    answers: {},
    documents,
    nameSearchChoice: null,
    proposedName: "",
    proposedDomain: "",
    cacResult: null,
    domainResult: null,
    notes: "",
    engagementId: "",
  };
}

/**
 * Same idea as buildPackageSnapshot() above, but for the "service"
 * track — used by a standalone service's "Get started" CTA outside the
 * wizard (the homepage's ServiceSection teaser and the /services page's
 * per-service cards) so clicking it skips straight past "intro"/
 * "catalog" into name-search or questions, exactly as if the client had
 * picked this service from the catalog step themselves. Mirrors
 * chooseItem()'s service branch exactly — `resolveSearchKind(item) !==
 * null ? "name-search" : "questions"` — so a pre-selected service can
 * never land on a step the wizard itself wouldn't have chosen for the
 * same item. Unlike the package track, there's no hasIntakeStep() gate
 * here: the service track's "questions" step always renders after
 * catalog/name-search regardless of whether the item has any intake
 * questions of its own (see hasIntakeStep's doc comment).
 */
export function buildServiceSnapshot(item: CatalogItem): OrderWizardSnapshot {
  const reqDocs = item.intake_required_documents ?? [];
  const documents = reqDocs.map((d) => ({
    key: d.type,
    type: d.type,
    label: d.label,
    required: d.required,
    description: "",
    removable: false,
    hadFile: false,
  }));

  return {
    track: "service",
    packageCategory: "business",
    step: resolveSearchKind(item) !== null ? "name-search" : "questions",
    businessType: "",
    selectedId: item.id,
    answers: {},
    documents,
    nameSearchChoice: null,
    proposedName: "",
    proposedDomain: "",
    cacResult: null,
    domainResult: null,
    notes: "",
    engagementId: "",
  };
}

// Mirrors chooseItem()'s step decision for whichever item arrives
// preselected via deep link (Browse.tsx's "Order" button for services;
// no current caller does this for packages, but OrderWizardController
// accepts package_id too). Duplicated as a standalone function rather
// than calling chooseItem() itself because this runs inside `step`'s
// useState lazy initializer, before the component's setters or the
// `catalog` memo exist yet — it only has the raw packages/services
// props to work with, same as OrderWizardController hands them over.
function resolveInitialStep(preselect: Preselect, packages: CatalogItem[], services: CatalogItem[]): StepKey {
  if (preselect.service_id != null) {
    const item = services.find((s) => s.id === preselect.service_id) ?? null;
    const needsSearch = resolveSearchKind(item) !== null;
    return needsSearch ? "name-search" : "questions";
  }
  if (preselect.package_id != null) {
    const item = packages.find((p) => p.id === preselect.package_id) ?? null;
    const needsSearch = item?.needs_domain_search || !!item?.name_search_entity_type;
    return needsSearch ? "name-search" : hasIntakeStep(item) ? "package-questions" : "review";
  }
  return preselect.track ? "catalog" : "intro";
}

// Companion to resolveInitialStep() — a deep-linked item landing on
// "questions"/"package-questions" (see above) still needs its
// required-document slots built from the item's resolved
// intake_required_documents (a service's own override if it has one,
// otherwise its ServiceType's; a package's ALWAYS its mapped
// ServiceType's — see Service::getIntakeRequiredDocumentsAttribute()/
// Package::getIntakeRequiredDocumentsAttribute()), same as chooseItem()
// does for a manual catalog pick. One shared branch for both tracks now
// (they read the same field either way) rather than "packages never
// populate documents" — that stopped being true the moment
// Package::$appends grew these two attributes.
function resolveInitialDocuments(preselect: Preselect, packages: CatalogItem[], services: CatalogItem[]): DocumentEntry[] {
  const item =
    preselect.service_id != null
      ? services.find((s) => s.id === preselect.service_id) ?? null
      : preselect.package_id != null
        ? packages.find((p) => p.id === preselect.package_id) ?? null
        : null;
  const reqDocs = item?.intake_required_documents ?? [];
  return reqDocs.map((d) => ({
    key: d.type,
    type: d.type,
    label: d.label,
    required: d.required,
    description: "",
    file: null,
    removable: false,
  }));
}

export function OrderWizard({ packages, services, engagements, preselect, resumeSnapshot = null, guardSubmit, submitNotice }: OrderWizardProps) {
  // Whether any resumed document slot HAD a file attached before it was
  // dropped (see OrderWizardSnapshot's doc comment — File objects never
  // survive the resume round trip). Read once, up front, so both the
  // `step` and `documents` initializers below can agree on it without
  // computing it twice.
  const resumedNeedsReattach = resumeSnapshot?.documents.some((d) => d.hadFile) ?? false;

  const [track, setTrack] = useState<Track | null>(resumeSnapshot ? resumeSnapshot.track : preselect.track);
  // Which package-track tile got clicked on "intro" — irrelevant once
  // track === "service". Defaults to "business" so a deep link that
  // preselects track=package (see Browse.tsx / OrderWizardController's
  // preselect prop) still shows the full registration catalog rather
  // than one filtered down to a single-purpose category it never chose.
  const [packageCategory, setPackageCategory] = useState<PackageCategory>(resumeSnapshot?.packageCategory ?? "business");
  // BUG FIX — this used to be `preselect.package_id || preselect.service_id
  // ? "review" : ...`, which sent every deep link (e.g. Browse.tsx's
  // "Order" button, which passes track=service + service_id) straight to
  // "review", bypassing chooseItem() entirely. That's fine for a package
  // with no per-item questions, but wrong for a service: it skipped the
  // "questions" step (intake_questions) and any name/domain-search step,
  // landing on review with blank answers and no document slots set up.
  // resolveInitialStep() below mirrors chooseItem()'s own decision logic
  // (defined as a plain function, not called via chooseItem(), because
  // this runs during the initial useState lazy-init, before `catalog` or
  // any setter exists) so a deep-linked service lands wherever a manually
  // clicked one would.
  //
  // Resuming is the same idea, one layer up: normally we'd just trust
  // resumeSnapshot.step, but if a document got dropped along the way we
  // route back to the questions step it belongs to instead, so the
  // client notices and re-attaches before ever reaching "review" again.
  const [step, setStep] = useState<StepKey>(() => {
    if (resumeSnapshot) {
      if (resumedNeedsReattach) {
        return resumeSnapshot.track === "service" ? "questions" : "package-questions";
      }
      return resumeSnapshot.step;
    }
    return resolveInitialStep(preselect, packages, services);
  });
  const [businessType, setBusinessType] = useState<string>(resumeSnapshot?.businessType ?? "");
  const [selectedId, setSelectedId] = useState<number | null>(
    resumeSnapshot ? resumeSnapshot.selectedId : preselect.package_id ?? preselect.service_id ?? null
  );
  const [answers, setAnswers] = useState<Record<string, string>>(resumeSnapshot?.answers ?? {});
  // Same bug as `step` above: a deep-linked service needs its required-
  // document slots pre-populated (chooseItem() does this from
  // serviceType.intake_required_documents), or the "questions" step it
  // now correctly lands on would render with no document slots at all.
  // Resuming rebuilds the same slots from the snapshot's metadata —
  // `file` always starts null here even for a slot that `hadFile`,
  // since the resumed step (above) sends the client straight back to
  // re-attach it.
  const [documents, setDocuments] = useState<DocumentEntry[]>(() =>
    resumeSnapshot
      ? resumeSnapshot.documents.map(({ hadFile, ...d }) => ({ ...d, file: null }))
      : resolveInitialDocuments(preselect, packages, services)
  );
  const [catalogSearch, setCatalogSearch] = useState("");

  // name-search step state — "own" means the client already has the
  // name/domain and just typed it in; "search" means they used the live
  // availability check below. Reset whenever the track or selected item
  // changes (chooseTrack/chooseItem), same as answers/documents.
  const [nameSearchChoice, setNameSearchChoice] = useState<"own" | "search" | null>(resumeSnapshot?.nameSearchChoice ?? null);
  const [proposedName, setProposedName] = useState(resumeSnapshot?.proposedName ?? "");
  const [proposedDomain, setProposedDomain] = useState(resumeSnapshot?.proposedDomain ?? "");
  const [cacResult, setCacResult] = useState<CacNameSearchResult | null>(resumeSnapshot?.cacResult ?? null);
  const [domainResult, setDomainResult] = useState<DomainSearchResult | null>(resumeSnapshot?.domainResult ?? null);

  const form = useForm({
    notes: resumeSnapshot?.notes ?? "",
    engagement_id: resumeSnapshot?.engagementId ?? "",
  });

  const catalog = useMemo(() => {
    if (track === "service") return services;
    if (track !== "package") return [];
    if (packageCategory === "business") {
      return packages.filter((p) => !BUSINESS_EXCLUDED_TYPES.includes((p.service_type as string) ?? ""));
    }
    return packages.filter((p) => p.service_type === PACKAGE_CATEGORY_SERVICE_TYPES[packageCategory]);
  }, [track, packageCategory, packages, services]);
  const filteredCatalog = useMemo(() => {
    if (!catalogSearch.trim()) return catalog;
    const q = catalogSearch.trim().toLowerCase();
    return catalog.filter((item) => item.name.toLowerCase().includes(q) || item.description?.toLowerCase().includes(q));
  }, [catalog, catalogSearch]);
  const selected = useMemo(() => catalog.find((c) => c.id === selectedId) ?? null, [catalog, selectedId]);

  // Groups the a-la-carte service catalog by ServiceType for display —
  // packages aren't grouped here since packageCategory already slices
  // them into single-purpose tabs (branding/virtual_address/digital_
  // marketing) or the general "business" bucket. service_type is only
  // ever an object on services (see CatalogItem's doc comment above);
  // a service with no serviceType relation falls into "Other" rather
  // than being dropped from the catalog.
  const groupedServiceCatalog = useMemo(() => {
    if (track !== "service") return null;
    const groups = new Map<string, CatalogItem[]>();
    filteredCatalog.forEach((item) => {
      const typeName =
        (typeof item.service_type === "object" && item.service_type?.name) || "Other";
      if (!groups.has(typeName)) groups.set(typeName, []);
      groups.get(typeName)!.push(item);
    });
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [track, filteredCatalog]);

  const intakeQuestions: IntakeQuestion[] = selected?.intake_questions ?? [];

  // Pre-fill (still editable) name/email/phone from the client's account and
  // business name / domain from the search step they just completed. Keys the
  // client has typed in (or cleared) are never refilled.
  const authUser = (usePage().props.auth as { user?: PrefillContext["user"] } | undefined)?.user ?? null;
  const touchedAnswers = useRef<Set<string>>(new Set());
  const onQuestionStep = (step === "questions" && track === "service") || (step === "package-questions" && track === "package");
  useEffect(() => {
    if (!onQuestionStep || intakeQuestions.length === 0) return;
    setAnswers((prev) =>
      applyPrefill(
        intakeQuestions,
        prev,
        { user: authUser, proposedName, proposedDomain },
        touchedAnswers.current
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onQuestionStep, selected?.id, proposedName, proposedDomain]);

  const missingAnswers = onQuestionStep ? missingRequired(intakeQuestions, answers) : [];

  // Long forms are shown one section at a time (progress bar + Back/Next);
  // documents ride on the last section. Forms without sections stay on one page.
  const [questionSegment, setQuestionSegment] = useState(0);
  useEffect(() => setQuestionSegment(0), [selected?.id, onQuestionStep]);
  const questionSegments = onQuestionStep ? segmentQuestions(intakeQuestions, answers) : [];
  const segmentTotal = Math.max(questionSegments.length, 1);
  const segmentIndex = Math.min(questionSegment, segmentTotal - 1);
  const currentSegment = questionSegments[segmentIndex];
  const onLastSegment = segmentIndex >= segmentTotal - 1;
  const missingInSegment = currentSegment ? missingRequired(currentSegment.questions, answers) : [];

  // Real pricing + copy for the 'hosting_plan' intake question, matched
  // off the same `services` prop this component already receives — see
  // HOSTING_PLAN_META's doc comment above for why.
  const hostingPlanOptions = useMemo(
    () =>
      Object.entries(HOSTING_PLAN_META).map(([tier, meta]) => {
        const svc = services.find((s) => s.name === `${tier} Hosting`);
        return {
          value: tier,
          price: svc?.price ?? null,
          description: svc?.description || meta.fallbackTagline,
          icon: meta.icon,
          badge: meta.badge,
        };
      }),
    [services]
  );

  // Which flavor of the name-search step (if either) applies to what's
  // currently selected — null skips the step entirely (chooseItem /
  // the "questions" step's Continue button both check this).
  const searchKind = useMemo<"name" | "domain" | null>(
    () => resolveSearchKind(selected),
    [selected]
  );

  // selected.name_search_entity_type is fully resolved server-side now
  // for both tracks (see CatalogItem's doc comment) — no more track
  // branching or SERVICE_NAME_SEARCH_ENTITY_TYPES lookup needed here.
  const nameSearchEntityType = useMemo<string | null>(() => {
    if (searchKind !== "name") return null;
    return selected?.name_search_entity_type ?? null;
  }, [searchKind, selected]);

  const searchKindLabel = searchKind === "domain" ? "domain" : "business name";

  const nameSearchReady =
    nameSearchChoice === "search"
      ? (searchKind === "name" && !!cacResult?.available) || (searchKind === "domain" && !!domainResult?.available)
      : nameSearchChoice === "own"
      ? searchKind === "name"
        ? proposedName.trim().length >= 3
        : proposedDomain.trim().length >= 4
      : false;

  const recommended = useMemo(() => {
    if (track !== "package" || packageCategory !== "business" || !businessType) return null;
    return packages.find((p) => `${(p.service_type as string) ?? ""} ${p.name}`.toLowerCase().includes(businessType)) ?? null;
  }, [track, packageCategory, businessType, packages]);

  const progressIndex = PROGRESS.findIndex(
    (p) =>
      p.key === step ||
      (p.key === "catalog" && (step === "questions" || step === "name-search" || step === "package-questions"))
  );

  function chooseTrack(t: Track, category: PackageCategory = "business") {
    setTrack(t);
    setPackageCategory(category);
    setSelectedId(null);
    setAnswers({});
    setDocuments([]);
    setCatalogSearch("");
    setNameSearchChoice(null);
    setProposedName("");
    setProposedDomain("");
    setCacResult(null);
    setDomainResult(null);
    // Only the "business" package category has a business-type question
    // to ask first — the other categories are already a single, known
    // service_type, so they go straight to a (pre-filtered) catalog.
    setStep(t === "package" && category === "business" ? "questions" : "catalog");
  }

  function chooseItem(id: number) {
    setSelectedId(id);
    setAnswers({});
    setNameSearchChoice(null);
    setProposedName("");
    setProposedDomain("");
    setCacResult(null);
    setDomainResult(null);

    if (track === "service") {
      const item = catalog.find((c) => c.id === id);
      const reqDocs = item?.intake_required_documents ?? [];

      setDocuments(
        reqDocs.map((d) => ({
          key: d.type,
          type: d.type,
          label: d.label,
          required: d.required,
          description: "",
          file: null,
          removable: false,
        }))
      );

      // Mirrors the package track just below: check up front whether
      // THIS service needs a business-name/domain-availability check
      // (resolved server-side now — see CatalogItem's doc comment), and
      // if so go there first — before the questions/document-upload
      // step, not after. Previously this always jumped straight to
      // "questions" and only checked searchKind once the client hit
      // Continue there, which meant every service showed the intake-
      // questions-and-uploads step regardless of whether a name/domain
      // still needed sorting out first.
      const needsSearch = resolveSearchKind(item) !== null;
      setStep(needsSearch ? "name-search" : "questions");
    } else {
      // Package track now mirrors the service track above: per-item
      // questions/documents come from the package's resolved
      // intake_questions/intake_required_documents (always its mapped
      // ServiceType's — see Package::getIntakeQuestionsAttribute() and
      // CatalogItem's doc comment), populated the same way. It can ALSO
      // need a name/domain-search step first (name_search_entity_type /
      // needs_domain_search) — that still takes priority, same order as
      // the service track (name-search settled before intake questions).
      // hasIntakeStep() below decides whether "package-questions" is
      // worth showing at all — most single-purpose packages
      // (reservation, tin_vat, virtual_address, digital_marketing) map
      // to a ServiceType with no schema set, so they still skip straight
      // to review/name-search exactly as before this change.
      const item = catalog.find((c) => c.id === id);
      const reqDocs = item?.intake_required_documents ?? [];

      setDocuments(
        reqDocs.map((d) => ({
          key: d.type,
          type: d.type,
          label: d.label,
          required: d.required,
          description: "",
          file: null,
          removable: false,
        }))
      );

      const needsSearch = item?.needs_domain_search || !!item?.name_search_entity_type;
      setStep(needsSearch ? "name-search" : hasIntakeStep(item) ? "package-questions" : "review");
    }
  }

  // Single catalog-card renderer shared by both the flat (package) and
  // grouped-by-service-type (service) layouts in the "catalog" step
  // below, so the two layouts can't drift out of sync visually.
  function renderCatalogItem(item: CatalogItem) {
    const Icon = resolveIcon(item.icon);
    return (
      <button
        key={item.id}
        onClick={() => chooseItem(item.id)}
        className={`flex items-start justify-between rounded-2xl border p-4 text-left ${
          recommended?.id === item.id ? "border-[#373461]" : "border-[#0A1F1C]/10"
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
            <Icon size={18} />
          </div>
          <div>
            <div className="text-[14.5px] font-semibold">
              <span>{item.name}</span>
              {recommended?.id === item.id && (
                <span className="ml-2 rounded-full bg-[#373461]/10 px-2 py-0.5 text-[11px] font-semibold text-[#373461]">
                  Recommended
                </span>
              )}
            </div>
            {item.description && <p className="mt-1 text-[13px] text-[#0A1F1C]/50">{item.description}</p>}
            {track === "package" && item.services && item.services.length > 0 && (
              <ul className="mt-2 space-y-1">
                {item.services.map((s) => (
                  <li key={s.id} className="flex items-start gap-1.5 text-[12.5px] text-[#0A1F1C]/55">
                    <Check size={12} className="mt-0.5 shrink-0 text-[#373461]/60" />
                    {s.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="shrink-0 text-[13px] font-semibold text-right">
          {item.price == null ? (
            <span className="text-[#0A1F1C]/50">Quote after assessment</span>
          ) : (
            `${formatMoney(item.price)}`
          )}
        </div>
      </button>
    );
  }

  function setAnswer(key: string, value: string) {
    touchedAnswers.current.add(key);
    setAnswers((prev) => ({ ...prev, [key]: value }));
  }

  function addDocument() {
    setDocuments((prev) => [
      ...prev,
      {
        key: `extra-${Date.now()}-${prev.length}`,
        type: "other",
        label: "",
        required: false,
        description: "",
        file: null,
        removable: true,
      },
    ]);
  }

  function updateDocument(key: string, patch: Partial<DocumentEntry>) {
    setDocuments((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  }

  function removeDocument(key: string) {
    setDocuments((prev) => prev.filter((d) => d.key !== key));
  }

  // Snapshot for guardSubmit/resumeSnapshot — see OrderWizardSnapshot's
  // doc comment. Built fresh at submit time rather than kept as a memo,
  // since it's only ever needed at that one moment.
  function buildSnapshot(): OrderWizardSnapshot {
    return {
      track,
      packageCategory,
      step,
      businessType,
      selectedId,
      answers,
      documents: documents.map(({ file, ...d }) => ({ ...d, hadFile: !!file })),
      nameSearchChoice,
      proposedName,
      proposedDomain,
      cacResult,
      domainResult,
      notes: form.data.notes,
      engagementId: form.data.engagement_id,
    };
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!track || !selected) return;

    if (guardSubmit?.(buildSnapshot())) return;

    const payload: Record<string, any> = { notes: form.data.notes };
    if (track === "package") {
      payload.package_id = selected.id;

      // Matches EngagementController::store()'s validation contract —
      // has_own_name/has_own_domain tell it to trust proposed_name/
      // proposed_domain as typed (the "I already have one" path) rather
      // than requiring a matching, still-fresh CacNameSearch/
      // DomainNameSearch row (the "check availability" path).
      if (searchKind === "name") {
        payload.proposed_name = proposedName.trim();
        if (nameSearchChoice === "own") {
          payload.has_own_name = true;
        } else if (cacResult) {
          payload.cac_name_search_id = cacResult.id;
        }
      } else if (searchKind === "domain") {
        payload.proposed_domain = proposedDomain.trim();
        if (nameSearchChoice === "own") {
          payload.has_own_domain = true;
        } else if (domainResult) {
          payload.domain_name_search_id = domainResult.id;
        }
      }

      // Package-track intake answers/documents — see the
      // "package-questions" step and Package::getIntakeQuestionsAttribute()/
      // getIntakeRequiredDocumentsAttribute(). Unlike the service branch
      // below, proposed_name/proposed_domain never need folding into
      // `answers` here — EngagementController::store() already has its
      // own dedicated, independently-verified columns for those (see
      // verifyNameSearch()/verifyDomainSearch()), so `answers` only ever
      // carries the package's OWN intake_questions.
      const packageAnswers = dropHiddenAnswers(intakeQuestions, answers);
      if (Object.keys(packageAnswers).length > 0) payload.answers = packageAnswers;

      const attachedPackageDocuments = documents.filter((d) => d.file);
      if (attachedPackageDocuments.length > 0) {
        payload.documents = attachedPackageDocuments.map((d) => ({
          type: d.type,
          description: d.removable ? d.description || null : null,
          file: d.file,
        }));
      }
    } else {
      payload.service_id = selected.id;
      if (form.data.engagement_id) payload.engagement_id = form.data.engagement_id;
      // A registration service's name check: send its id so the server can
      // verify it and record it on the order (details.cac_name_search_id).
      // That record is what makes this order count as "name searched and
      // paid for" for the free-search allowance; the "I already have a name"
      // path has no search to record.
      if (searchKind === "name" && nameSearchChoice !== "own" && cacResult) {
        payload.cac_name_search_id = cacResult.id;
      }

      // ServiceOrder still has no proposed_name/cac_name_search_id
      // columns the way Engagement does — see the StepKey comment
      // above. Extending needs_domain_search/name_search_entity_type to
      // resolve per-service (see CatalogItem's doc comment) only changed
      // WHETHER this step shows for a given service, not what happens to
      // its result — that still just rides along in the same free-text
      // `answers` bag ServiceOrderController::store() already accepts
      // and stores as-is (details.answers) — an advisor reviewing the
      // order sees exactly what name/domain the client wants, same trust
      // level as every other intake answer, just not independently
      // re-verified server-side the way a package's is.
      const finalAnswers = { ...dropHiddenAnswers(intakeQuestions, answers) };
      if (searchKind === "name" && proposedName.trim()) {
        finalAnswers.proposed_name = proposedName.trim();
      } else if (searchKind === "domain" && proposedDomain.trim()) {
        finalAnswers.proposed_domain = proposedDomain.trim();
      }
      if (Object.keys(finalAnswers).length > 0) payload.answers = finalAnswers;

      const attachedDocuments = documents.filter((d) => d.file);
      if (attachedDocuments.length > 0) {
        payload.documents = attachedDocuments.map((d) => ({
          type: d.type,
          description: d.removable ? d.description || null : null,
          file: d.file,
        }));
      }
    }

    const endpoint = track === "package" ? route("portal.business-registration.store") : route("portal.services.store");

    // pay_now — this wizard is mounted both as a real portal page
    // (pages/client/orders/New.tsx) and inside OrderModal off the public
    // header's "Order a service" button. The portal page has its own
    // order show page to land on with a separate "Pay" button, but the
    // header CTA's guest/guarded flow has nothing better to redirect to
    // after auth than straight into checkout — same reasoning as
    // VirtualAddressOrderController::store()'s pay_now flag (see
    // InitializesPaystackPayment's doc comment). Always sending it here
    // is safe either way: EngagementController::store()/
    // ServiceOrderController::store() just redirect into Paystack
    // instead of the plain show/index page when set.
    payload.pay_now = 1;

    // forceFormData — payload can contain File objects once documents are
    // attached; Inertia auto-detects this and switches to multipart, but
    // being explicit avoids relying on that detection for the package
    // track's plain-JSON case vs the service track's mixed case.
    router.post(endpoint, payload, { forceFormData: true });
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Step indicator */}
        <div className="mb-6 flex items-center gap-2">
          {PROGRESS.map((p, i) => (
            <div key={p.key} className="flex flex-1 items-center gap-2">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${
                  i <= progressIndex ? "bg-[#373461] text-white" : "bg-[#0A1F1C]/8 text-[#0A1F1C]/40"
                }`}
              >
                {i + 1}
              </div>
              <span className={`text-[12.5px] font-medium ${i <= progressIndex ? "text-[#0A1F1C]" : "text-[#0A1F1C]/40"}`}>
                {p.label}
              </span>
              {i < PROGRESS.length - 1 && <div className="mx-1 h-px flex-1 bg-[#0A1F1C]/8" />}
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6">
          {/* Step: intro — what do you need */}
          {step === "intro" && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">What are you looking to do?</h1>
              <p className="mb-5 text-[13px] text-[#0A1F1C]/50">This decides which questions we ask next.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() => chooseTrack("package", "business")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
                    <Building2 size={18} />
                  </div>
                  <div className="text-[14.5px] font-semibold">Register a business</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    Business name, limited company, or incorporated trustees — a full CAC registration package.
                  </p>
                </button>
                <button
                  onClick={() => chooseTrack("service")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
                    <ListChecks size={18} />
                  </div>
                  <div className="text-[14.5px] font-semibold">Order a specific service</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    A single service on its own — no full registration package involved.
                  </p>
                </button>
              </div>

              <p className="mb-3 mt-6 text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">
                Or order one of these directly
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() => chooseTrack("package", "branding")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
                    <Palette size={18} />
                  </div>
                  <div className="text-[14.5px] font-semibold">Register a brand identity</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    A logo and brand identity for your business — no full registration involved.
                  </p>
                </button>
                <button
                  onClick={() => chooseTrack("package", "domain_registration")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
                    <Globe size={18} />
                  </div>
                  <div className="text-[14.5px] font-semibold">Register a domain</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    A domain name, standard hosting, and website development — bundled together.
                  </p>
                </button>
                <button
                  onClick={() => chooseTrack("package", "virtual_address")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
                    <MapPin size={18} />
                  </div>
                  <div className="text-[14.5px] font-semibold">Order a virtual address</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    A registered office address for correspondence and CAC filings.
                  </p>
                </button>
                <button
                  onClick={() => chooseTrack("package", "digital_marketing")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                >
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
                    <Megaphone size={18} />
                  </div>
                  <div className="text-[14.5px] font-semibold">Subscribe to digital marketing</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    Ongoing SEO and social media management, billed monthly.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Step: questions — package track's hardcoded business-type step */}
          {step === "questions" && track === "package" && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">A couple of quick questions</h1>
              <p className="mb-5 text-[13px] text-[#0A1F1C]/50">
                We'll use this to point you at the right package — you can still pick any package on the next screen.
              </p>
              <div className="mb-5">
                <div className="mb-2 text-[13px] font-medium text-[#0A1F1C]/70">What are you registering?</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {[
                    { key: "business name", label: "Business name" },
                    { key: "limited", label: "Limited company" },
                    { key: "ngo", label: "NGO / incorporated trustees" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => setBusinessType(opt.key)}
                      className={`rounded-xl border px-3 py-2 text-[13px] font-medium ${
                        businessType === opt.key ? "border-[#373461] bg-[#373461]/5" : "border-[#0A1F1C]/10"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-between">
                <button onClick={() => setStep("intro")} className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]">
                  ← Back
                </button>
                <button
                  disabled={!businessType}
                  onClick={() => setStep("catalog")}
                  className="rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-40"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* Step: questions — service track, dynamic per chosen service.
              Comes AFTER catalog here (unlike the package track's
              business-type step), since which questions to render is
              only known once a specific service has been picked — its
              own resolved intake_questions (its override, or its
              serviceType's — see CatalogItem's doc comment). Also comes
              AFTER name-search whenever this service needs one (see
              chooseItem/resolveSearchKind) — the same order the package
              track already used, just applied here too, so a business-
              name/domain check is always settled before the client is
              asked service-specific questions and document uploads.

              Also renders for the package track's "package-questions"
              step now — same JSX, same underlying data (selected.
              intake_questions/intake_required_documents resolve for
              packages too now, always from their mapped ServiceType —
              see Package::getIntakeQuestionsAttribute()), just reached
              via a different step key so it doesn't collide with the
              package track's OTHER "questions" step (the hardcoded
              pre-catalog business-type picker, gated on selectedId ===
              null instead — see that block below). Nothing inside this
              block branches on `track`, so one shared block covers both
              step keys without duplicating ~100 lines of markup. */}
          {((step === "questions" && track === "service") || (step === "package-questions" && track === "package")) &&
            selected && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">Tell us about your {selected.name.toLowerCase()}</h1>
              <p className="mb-5 text-[13px] text-[#0A1F1C]/50">
                A few details specific to this service — helps us get it right the first time.
              </p>
              {resumedNeedsReattach && (
                <p className="mb-5 rounded-lg border border-[#B3401F]/25 bg-[#B3401F]/5 px-3 py-2.5 text-[12.5px] text-[#B3401F]">
                  You're back — everything else you entered is still here, but files can't survive a sign-in, so please
                  re-attach any documents below before continuing.
                </p>
              )}
              {segmentTotal > 1 && (
                <div className="mb-5">
                  <IntakeProgress current={segmentIndex} total={segmentTotal} group={selected.name} title={currentSegment?.title} />
                </div>
              )}
              <div className="mb-5 space-y-4">
                <IntakeQuestionList
                  questions={currentSegment ? currentSegment.questions : []}
                  answers={answers}
                  onChange={setAnswer}
                  variant="wizard"
                  hideSections
                  renderOverride={(q) =>
                    q.type === "select" && q.key === "hosting_plan" ? (
                      <div className="grid gap-3 sm:grid-cols-3">
                          {hostingPlanOptions.map((plan) => {
                            const Icon = plan.icon;
                            const isSelected = answers[q.key] === plan.value;
                            return (
                              <button
                                key={plan.value}
                                type="button"
                                onClick={() => setAnswer(q.key, plan.value)}
                                className={`relative flex flex-col items-start gap-2.5 rounded-2xl border p-4 pt-5 text-left transition-all ${
                                  isSelected
                                    ? "border-[#373461] bg-gradient-to-b from-[#373461]/[0.06] to-transparent shadow-lg shadow-[#373461]/10 ring-1 ring-[#373461]/25"
                                    : "border-[#0A1F1C]/10 hover:border-[#373461]/30 hover:bg-[#373461]/[0.02]"
                                }`}
                              >
                                {plan.badge && (
                                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#D4A954] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0A1F1C] shadow-sm shadow-black/10">
                                    {plan.badge}
                                  </span>
                                )}
                                <div className="flex w-full items-start justify-between">
                                  <div
                                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                                      isSelected ? "bg-[#373461] text-white" : "bg-[#373461]/8 text-[#373461]"
                                    }`}
                                  >
                                    <Icon size={17} />
                                  </div>
                                  <span
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                      isSelected ? "border-[#373461] bg-[#373461]" : "border-[#0A1F1C]/20"
                                    }`}
                                  >
                                    {isSelected && <Check size={12} className="text-white" strokeWidth={3} />}
                                  </span>
                                </div>
                                <div className="text-[14px] font-semibold text-[#0A1F1C]">{plan.value}</div>
                                <div className="text-[18px] font-bold tracking-tight text-[#373461]">
                                  {plan.price == null ? "Custom" : `${formatMoney(plan.price)}`}
                                </div>
                                <p className="text-[12px] leading-snug text-[#0A1F1C]/50">{plan.description}</p>
                              </button>
                            );
                          })}
                        </div>
                    ) : null
                  }
                />
              </div>

              {onLastSegment && (
              <div className="mb-5">
                  <div className="mb-2 text-[13px] font-medium text-[#0A1F1C]/70">Documents</div>
                  <div className="space-y-3">
                    {documents.map((doc) => (
                      <div key={doc.key} className="rounded-xl border border-[#0A1F1C]/8 p-3">
                        {doc.removable ? (
                          <input
                            type="text"
                            placeholder="What is this document? (e.g. Proof of address)"
                            value={doc.description}
                            onChange={(e) => updateDocument(doc.key, { description: e.target.value })}
                            className="mb-2 w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px] outline-none focus:border-[#373461]"
                          />
                        ) : (
                          <div className="mb-2 text-[13px] font-medium text-[#0A1F1C]">
                            <span>{doc.label}</span>
                            {!doc.required && <span className="ml-1 text-[#0A1F1C]/40">(optional)</span>}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="file"
                            onChange={(e) => updateDocument(doc.key, { file: e.target.files?.[0] ?? null })}
                            className="flex-1 text-[12.5px]"
                          />
                          {doc.removable && (
                            <button
                              type="button"
                              onClick={() => removeDocument(doc.key)}
                              className="text-[12px] font-semibold text-[#B3401F] hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={addDocument}
                    className="mt-3 text-[13px] font-semibold text-[#373461] hover:underline"
                  >
                    + Add another document
                  </button>
              </div>
              )}

              <div className="flex justify-between">
                <button
                  onClick={() =>
                    segmentIndex > 0 ? setQuestionSegment(segmentIndex - 1) : setStep(searchKind ? "name-search" : "catalog")
                  }
                  className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
                >
                  ← Back
                </button>
                {onLastSegment ? (
                  <button
                    onClick={() => setStep("review")}
                    disabled={missingAnswers.length > 0}
                    className="rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    onClick={() => setQuestionSegment(segmentIndex + 1)}
                    disabled={missingInSegment.length > 0}
                    className="rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                )}
              </div>
              {(onLastSegment ? missingAnswers : missingInSegment).length > 0 && (
                <p className="mt-2 text-right text-[12px] text-[#B3401F]">
                  Still needed: {(onLastSegment ? missingAnswers : missingInSegment).slice(0, 4).map((q) => q.label).join("; ")}
                  {(onLastSegment ? missingAnswers : missingInSegment).length > 4
                    ? ` and ${(onLastSegment ? missingAnswers : missingInSegment).length - 4} more`
                    : ""}
                </p>
              )}
            </div>
          )}

          {/* Step: catalog — pick a package or service */}
          {step === "catalog" && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">
                {track === "package" ? "Choose your package" : "Choose a service"}
              </h1>
              {recommended && (
                <p className="mb-4 text-[13px] text-[#0A1F1C]/50">
                  Based on your answer, <span className="font-semibold text-[#0A1F1C]">{recommended.name}</span> looks
                  like a good fit — but any package below works.
                </p>
              )}
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder={track === "package" ? "Search packages…" : "Search services…"}
                className="mb-4 w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#373461]"
              />
              <div className="grid gap-3">
                {track === "service" && groupedServiceCatalog
                  ? groupedServiceCatalog.map(([typeName, items]) => (
                      <div key={typeName}>
                        <h2 className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-wide text-[#0A1F1C]/40 first:mt-0">
                          {typeName}
                        </h2>
                        <div className="grid gap-3">{items.map((item) => renderCatalogItem(item))}</div>
                      </div>
                    ))
                  : filteredCatalog.map((item) => renderCatalogItem(item))}
                {filteredCatalog.length === 0 && (
                  <p className="py-6 text-center text-[13px] text-[#0A1F1C]/40">No matches for "{catalogSearch}".</p>
                )}
              </div>
              <button
                onClick={() => setStep(track === "package" && packageCategory === "business" ? "questions" : "intro")}
                className="mt-4 text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
              >
                ← Back
              </button>
            </div>
          )}

          {/* Step: name-search — "do you already have a name/domain, or
              want to check availability" for whichever the selected
              package/service needs (never both — see searchKind). */}
          {step === "name-search" && selected && searchKind && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">
                Do you already have a {searchKindLabel}?
              </h1>
              <p className="mb-5 text-[13px] text-[#0A1F1C]/50">
                {searchKind === "name"
                  ? "If you've already reserved or registered this name, tell us directly. Otherwise we can check availability with CAC for you now."
                  : "If you already own this domain, tell us directly. Otherwise we can check availability for you now."}
              </p>

              {nameSearchChoice === null && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    onClick={() => setNameSearchChoice("search")}
                    className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                  >
                    <div className="text-[14.5px] font-semibold">Check availability</div>
                    <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                      {searchKind === "name"
                        ? "I need to find out if my proposed name is free."
                        : "I need to find out if my proposed domain is free."}
                    </p>
                  </button>
                  <button
                    onClick={() => setNameSearchChoice("own")}
                    className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#373461]"
                  >
                    <div className="text-[14.5px] font-semibold">I already have one</div>
                    <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                      {searchKind === "name"
                        ? "This name is already reserved or registered to me."
                        : "I already own this domain."}
                    </p>
                  </button>
                </div>
              )}

              {nameSearchChoice === "search" && (
                <div className="mb-2 rounded-2xl border border-[#0A1F1C]/10 p-4">
                  {searchKind === "name" && nameSearchEntityType ? (
                    <CacNameSearchField
                      entityType={nameSearchEntityType}
                      resetKey={selected.id}
                      onChange={(r) => {
                        setCacResult(r);
                        setProposedName(r?.name ?? "");
                      }}
                    />
                  ) : (
                    <DomainSearchField
                      resetKey={selected.id}
                      theme="light"
                      onChange={(r) => {
                        setDomainResult(r);
                        setProposedDomain(r?.domain ?? "");
                      }}
                    />
                  )}
                  <button
                    onClick={() => {
                      setNameSearchChoice(null);
                      setCacResult(null);
                      setDomainResult(null);
                      setProposedName("");
                      setProposedDomain("");
                    }}
                    className="mt-3 text-[12.5px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
                  >
                    ← Choose differently
                  </button>
                </div>
              )}

              {nameSearchChoice === "own" && (
                <div className="mb-2 rounded-2xl border border-[#0A1F1C]/10 p-4">
                  <label className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
                    {searchKind === "name" ? "Your registered business name" : "Your domain"}
                  </label>
                  <input
                    type="text"
                    value={searchKind === "name" ? proposedName : proposedDomain}
                    onChange={(e) =>
                      searchKind === "name" ? setProposedName(e.target.value) : setProposedDomain(e.target.value)
                    }
                    placeholder={searchKind === "name" ? "e.g. Formation Ventures" : "yourbusiness.com.ng"}
                    className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#373461]"
                  />
                  <button
                    onClick={() => {
                      setNameSearchChoice(null);
                      setProposedName("");
                      setProposedDomain("");
                    }}
                    className="mt-3 text-[12.5px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
                  >
                    ← Choose differently
                  </button>
                </div>
              )}

              <div className="mt-5 flex justify-between">
                <button
                  onClick={() => setStep("catalog")}
                  className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
                >
                  ← Back
                </button>
                <button
                  disabled={!nameSearchReady}
                  onClick={() =>
                    setStep(
                      track === "service"
                        ? "questions"
                        : hasIntakeStep(selected)
                        ? "package-questions"
                        : "review"
                    )
                  }
                  className="rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-40"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* Step: review, notes, submit */}
          {step === "review" && selected && (
            <form onSubmit={submit}>
              <h1 className="mb-5 text-[16px] font-semibold">Review your order</h1>

              <div className="mb-5 rounded-xl border border-[#0A1F1C]/8 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[14.5px] font-semibold">{selected.name}</div>
                    <div className="text-[12.5px] text-[#0A1F1C]/50">
                      {track === "package" ? "Business registration package" : "Service"}
                    </div>
                  </div>
                  <div className="text-[15px] font-semibold">
                    {selected.price == null ? (
                      <span className="text-[13px] text-[#0A1F1C]/50">Quote after assessment</span>
                    ) : (
                      `${formatMoney(selected.price)}`
                    )}
                  </div>
                </div>

                {selected.price == null && (
                  <div className="mt-3 border-t border-[#0A1F1C]/8 pt-3">
                    <p className="text-[12.5px] text-[#0A1F1C]/60">
                      This service doesn't have a fixed price — the exact amount depends on what your job involves.
                      Once you submit, our team will review the details you've provided and confirm the price. You'll
                      be notified and asked to pay before the work begins.
                    </p>
                  </div>
                )}

                {(proposedName || proposedDomain) && (
                  <div className="mt-3 space-y-1 border-t border-[#0A1F1C]/8 pt-3">
                    <div className="text-[12.5px] text-[#0A1F1C]/60">
                      <span className="text-[#0A1F1C]/40">{searchKind === "domain" ? "Domain: " : "Business name: "}</span>
                      <span>{searchKind === "domain" ? proposedDomain : proposedName}</span>
                      {nameSearchChoice === "own" && (
                        <span className="text-[#0A1F1C]/40"> — not yet verified, we'll confirm on our end</span>
                      )}
                    </div>
                  </div>
                )}

                {Object.keys(answers).length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-[#0A1F1C]/8 pt-3">
                    {intakeQuestions
                      .filter((q) => answers[q.key])
                      .map((q) => (
                        <div key={q.key} className="text-[12.5px] text-[#0A1F1C]/60">
                          <span className="text-[#0A1F1C]/40">{q.label}: </span>
                          {answers[q.key]}
                        </div>
                      ))}
                  </div>
                )}

                {documents.filter((d) => d.file).length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-[#0A1F1C]/8 pt-3">
                    <p className="mb-1 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Documents attached</p>
                    {documents
                      .filter((d) => d.file)
                      .map((d) => (
                        <div key={d.key} className="text-[12.5px] text-[#0A1F1C]/60">
                          {d.removable ? d.description || "Additional document" : d.label}
                          <span className="text-[#0A1F1C]/40"> — {d.file?.name}</span>
                        </div>
                      ))}
                  </div>
                )}

                {documents.some((d) => d.required && !d.file) && (
                  <p className="mt-3 border-t border-[#0A1F1C]/8 pt-3 text-[12.5px] text-[#B3401F]">
                    {documents.filter((d) => d.required && !d.file).length === 1
                      ? "One required document hasn't been attached yet"
                      : `${documents.filter((d) => d.required && !d.file).length} required documents haven't been attached yet`}
                    — you can still upload it from your order page after submitting.
                  </p>
                )}
              </div>

              <div className="mb-5">
                <label className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
                  Anything we should know before we start? (optional)
                </label>
                <textarea
                  value={form.data.notes}
                  onChange={(e) => form.setData("notes", e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#373461]"
                />
              </div>

              {track === "service" && engagements.length > 0 && (
                <div className="mb-5">
                  <label className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
                    Attach to an in-progress registration (optional)
                  </label>
                  <select
                    value={form.data.engagement_id}
                    onChange={(e) => form.setData("engagement_id", e.target.value)}
                    className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#373461]"
                  >
                    <option value="">No — standalone order</option>
                    {engagements.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.reference}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {submitNotice && <div className="mb-3.5">{submitNotice}</div>}

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setStep(
                      track === "service"
                        ? "questions"
                        : hasIntakeStep(selected)
                        ? "package-questions"
                        : searchKind
                        ? "name-search"
                        : "catalog"
                    )
                  }
                  className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={form.processing}
                  className="rounded-lg bg-[#373461] px-5 py-2 text-[13.5px] font-semibold text-white disabled:opacity-50"
                >
                  {form.processing ? "Submitting…" : "Submit & continue"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
  );
}