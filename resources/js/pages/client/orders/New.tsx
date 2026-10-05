import { Head } from "@inertiajs/react";
import { OrderWizard } from "@/components/order-wizard";

// Assumption: no client-portal layout was shared, so this page doesn't
// wrap itself in one — add `ClientLayout` the same way it's used
// elsewhere in the portal.

/**
 * Thin page wrapper around OrderWizard (components/order-wizard.tsx) —
 * all the actual step-by-step flow logic lives there now, extracted so
 * components/ui/order-modal.tsx (the header's "Order a service" button)
 * can mount the exact same flow inside a modal instead of navigating
 * here. See that file's OrderWizard doc comment for the full rationale.
 */

interface IntakeQuestion {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  options?: string[];
}

interface IntakeRequiredDocument {
  type: string;
  label: string;
  required: boolean;
}

interface ServiceTypeInfo {
  id: number;
  name: string;
  slug?: string;
  intake_questions?: IntakeQuestion[];
  intake_required_documents?: IntakeRequiredDocument[];
}

interface CatalogItem {
  id: number;
  name: string;
  description?: string | null;
  price: number | null;
  icon?: string | null;
  service_type?: string | ServiceTypeInfo | null;
  name_search_entity_type?: string | null;
  needs_domain_search?: boolean;
  services?: { id: number; name: string }[];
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

interface NewOrderProps {
  packages: CatalogItem[];
  services: CatalogItem[];
  engagements: EngagementOption[];
  preselect: Preselect;
}

export default function New({ packages, services, engagements, preselect }: NewOrderProps) {
  return (
    <>
      <Head title="New Order" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">New Order</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Start a new service order in a few quick steps.</p>
      </div>

      <OrderWizard packages={packages} services={services} engagements={engagements} preselect={preselect} />
    </>
  );
}

New.layout = {
  breadcrumbs: [
    { title: "New order", href: "/portal/orders/new" },
  ],
};
