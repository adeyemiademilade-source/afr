import { usePage } from '@inertiajs/react';
import { withDefaults } from '@/lib/section-content';

/**
 * Admin-editable copy for the cart, the domain / business-name search fields and
 * the "before you add this to your cart" prompt (Admin > Website pages >
 * "Cart & domain search"). The page is shared with every Inertia response as
 * `checkoutCopy`, because these components appear on public pages, the cart and
 * the client order wizard alike.
 *
 * Each field falls back to the built-in default, so a missing or cleared value
 * never renders blank.
 */
export function useCheckoutCopy<T extends Record<string, unknown>>(section: string, defaults: T): T {
  const { checkoutCopy } = usePage().props as unknown as { checkoutCopy?: Record<string, Record<string, unknown>> };
  return withDefaults(defaults, checkoutCopy?.[section]);
}

/** Cart button / domain panel labels shared by the package and service detail pages. */
export const DEFAULT_CART_BUTTONS = {
  inYourCartLabel: "In your cart",
  inCartLabel: "In cart",
  viewCartLabel: "View cart",
  addToCartLabel: "Add to cart",
  requestQuoteLabel: "Request a quote",
  updateCartWithLabel: "Update cart with",
  updateCartLabel: "Update cart",
  checkDomainToContinueLabel: "Check a domain to continue",
  talkToAdvisorLabel: "Talk to an advisor",
  yourDomainLabel: "Your domain",
  changeLabel: "Change",
  keepLabel: "Keep",
  companyNameLabel: "Your company name",
  domainPricingLabel: "Pricing",
  domainCheckPrompt: "Check a domain",
  domainPricePrefix: "Price for",
  domainOnlyNote: "Domain registration only — no hosting",
  domainPriceNote: "Price depends on the extension you choose",
  domainCheckedNote: "Availability already checked — you won't need to search again after payment.",
  domainConfirmLaterNote: "You'll confirm this domain after payment.",
};
