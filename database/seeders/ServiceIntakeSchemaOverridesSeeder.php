<?php

namespace Database\Seeders;

use App\Models\Service;
use Illuminate\Database\Seeder;

class ServiceIntakeSchemaOverridesSeeder extends Seeder
{
    /**
     * Per-service intake_schema AND search_override overrides — see
     * 2026_08_28_090000_add_intake_schema_to_services_table /
     * 2026_08_28_120000_add_search_override_to_services_table and
     * Service::getIntakeQuestionsAttribute()/
     * getIntakeRequiredDocumentsAttribute()/getNeedsDomainSearchAttribute()/
     * getNameSearchEntityTypeAttribute().
     *
     * Only exists because a handful of services don't fit their
     * ServiceType's shared defaults (ServiceTypeIntakeSchemaSeeder sets
     * one intake schema per TYPE, and ServiceType::NAME_SEARCH_ENTITY_TYPES
     * / DOMAIN_SEARCH_TYPE_SLUGS set one search behavior per type — most
     * services under a type genuinely share both, this seeder is the
     * exception list for the ones that don't). Everything below was
     * flagged in the "analyze and confirm ... questions are appropriate
     * to each individual service" review (intake_schema entries) or the
     * "extend the domain-search step to work per-service" follow-up
     * (search_override entries):
     *
     *   - 'domain-hosting' (Domain Name Registration, Website
     *     Development, Standard Web Hosting, Google Workspace/M365 Email
     *     Setup) is itself a SPLIT of the old 'branding' type — see
     *     ServiceSeeder's domain-hosting block, ServiceTypeSeeder, and
     *     ServiceType::DOMAIN_SEARCH_TYPE_SLUGS. Before that split,
     *     'branding' mixed real design work (Logo Design, Full Brand
     *     Kit, ...) with unrelated web/domain infrastructure, which had
     *     two knock-on problems this seeder still has to patch per
     *     service even after the split: 'domain-hosting''s own shared
     *     schema (hosting_plan/pages_needed/...) still doesn't fit a
     *     plain domain purchase, and its DOMAIN_SEARCH_TYPE_SLUGS default
     *     (every service in this type gets the domain-search step unless
     *     overridden) doesn't fit a service that already asks its own
     *     inline domain-status question.
     *   - 'digital-marketing' has one service ("1 Year Free Domain")
     *     that doesn't fit its channels/budget/audience question set
     *     either — and needs the domain-search step ITS type never
     *     triggers (only 'domain-hosting' does by default), hence its
     *     search_override below.
     *   - 'corporate-banking' forces its free referral service through
     *     the same heavy required-document set as full account opening.
     *
     * Must run after ServiceSeeder (needs these rows to exist by slug).
     * Every service NOT listed here keeps inheriting its ServiceType's
     * defaults unchanged — most of the catalogue is fine as-is; see the
     * "already done well" section of that same review (hr-operations,
     * accounting, trademark).
     */
    public function run(): void
    {
        $intakeOverrides = [
            // Already collected via the wizard's own domain-search step
            // ('domain-hosting' is in ServiceType::DOMAIN_SEARCH_TYPE_SLUGS,
            // and this service belongs to that type) — asking again here
            // would just duplicate the search step, and its type's
            // shared hosting_plan/pages_needed/... questions don't apply
            // to a plain domain purchase at all. The one question kept
            // is a hosting upsell, asked only once a domain's been found —
            // see the entry itself for what it does.
            'domain-name-registration' => [
                'questions' => [
                    // The only question this service asks beyond the
                    // domain-search step itself — an upsell into one of
                    // the hosting tiers (the four "... Web Hosting (Yearly)"
                    // services in the catalogue; each option must be exactly
                    // a service name, since the order is looked up by name)
                    // once a domain's actually been found/chosen.
                    // Answering with one of the tiers auto-creates
                    // a companion hosting order for the registered
                    // domain — see Client\ServiceOrderController::store().
                    ['key' => 'hosting_package', 'label' => 'Add hosting to this domain?', 'type' => 'select', 'options' => ['No, just the domain', 'Starter Web Hosting (Yearly)', 'Basic Web Hosting (Yearly)', 'Standard Web Hosting (Yearly)', 'Business Web Hosting (Yearly)']],
                ],
                'required_documents' => [],
            ],

            // RENAMED from 'custom-corporate-website-design' when this
            // service moved 'branding' -> 'domain-hosting' (see
            // ServiceSeeder) — same override content, just re-keyed to
            // the new slug the rename produced.
            'website-development' => [
                'questions' => [
                    ['key' => 'design_style', 'label' => 'Preferred design style (e.g. modern, corporate, minimal)', 'type' => 'text'],
                    ['key' => 'color_scheme', 'label' => 'Preferred color scheme', 'type' => 'text'],
                    ['key' => 'pages_needed', 'label' => 'How many pages, roughly?', 'type' => 'text'],
                    ['key' => 'has_existing_brand_assets', 'label' => 'Do you have existing brand/logo assets to build the design around?', 'type' => 'select', 'options' => ['Yes', 'No']],
                ],
                'required_documents' => [
                    ['type' => 'brand_guidelines', 'label' => 'Existing brand guidelines or logo files, if any', 'required' => false],
                    ['type' => 'reference_images', 'label' => 'Reference images or inspiration', 'required' => false],
                ],
            ],

            // RENAMED + MOVED from 'website-setup' (was
            // 'digital-marketing') when this service became a hosting
            // offering under the new 'domain-hosting' type (see
            // ServiceSeeder) — replaces that old site_goal/
            // has_existing_content question set (written for a generic
            // "get a basic website" service) with one that actually fits
            // a hosting product: which plan, whether the client is
            // bringing their own domain or registering one here, and how
            // many mailboxes they need on it. The domain_status question
            // here is WHY this service also gets a search_override below
            // turning off the separate domain-search step — asking both
            // would be redundant, and this inline question is enough for
            // a hosting order (unlike an actual domain PURCHASE, which
            // still goes through the real search/availability step via
            // 'domain-name-registration' above).
            'standard-web-hosting' => [
                'questions' => [
                    ['key' => 'hosting_plan', 'label' => 'Preferred hosting plan', 'type' => 'select', 'options' => ['Basic', 'Standard', 'Business']],
                    ['key' => 'domain_status', 'label' => 'Domain status', 'type' => 'select', 'options' => ['I already have a domain', "I'm registering one as part of this order"]],
                    ['key' => 'email_accounts_needed', 'label' => 'How many email mailboxes do you need on this domain?', 'type' => 'text'],
                ],
                'required_documents' => [],
            ],

            // Basic/Standard/Business Hosting — same domain_status/
            // mailbox questions as 'standard-web-hosting' above, minus
            // its hosting_plan question: the plan is which of these
            // three the client bought, not a separate answer to collect.
            'basic-hosting' => [
                'questions' => [
                    ['key' => 'domain_status', 'label' => 'Domain status', 'type' => 'select', 'options' => ['I already have a domain', "I'm registering one as part of this order"]],
                    ['key' => 'email_accounts_needed', 'label' => 'How many email mailboxes do you need on this domain?', 'type' => 'text'],
                ],
                'required_documents' => [],
            ],
            'standard-hosting' => [
                'questions' => [
                    ['key' => 'domain_status', 'label' => 'Domain status', 'type' => 'select', 'options' => ['I already have a domain', "I'm registering one as part of this order"]],
                    ['key' => 'email_accounts_needed', 'label' => 'How many email mailboxes do you need on this domain?', 'type' => 'text'],
                ],
                'required_documents' => [],
            ],
            'business-hosting' => [
                'questions' => [
                    ['key' => 'domain_status', 'label' => 'Domain status', 'type' => 'select', 'options' => ['I already have a domain', "I'm registering one as part of this order"]],
                    ['key' => 'email_accounts_needed', 'label' => 'How many email mailboxes do you need on this domain?', 'type' => 'text'],
                ],
                'required_documents' => [],
            ],

            'google-workspace-microsoft-365-email-setup' => [
                'questions' => [
                    ['key' => 'platform_preference', 'label' => 'Platform', 'type' => 'select', 'options' => ['Google Workspace', 'Microsoft 365', "Not sure — recommend one"]],
                    ['key' => 'number_of_mailboxes', 'label' => 'How many mailboxes do you need?', 'type' => 'text'],
                    ['key' => 'domain_status', 'label' => 'Domain status', 'type' => 'select', 'options' => ['I already have a domain', "I'm registering one as part of this order"]],
                ],
                'required_documents' => [],
            ],

            // No proposed_domain_name/preferred_tld question here (unlike
            // the first draft of this override) — now that this service
            // has search_override below, the wizard's own domain-search
            // step (DomainExtensionPicker, same one 'domain-hosting'
            // services use) collects the proposed domain + extension
            // together BEFORE this question step ever renders. Asking
            // for it again here would just duplicate that.
            '1-year-free-domain' => [
                'questions' => [],
                'required_documents' => [],
            ],

            // Described as a free, consent-driven referral — not full
            // account opening — so this drops the board-resolution/
            // MEMART/TIN-certificate/per-signatory-ID document set that
            // 'corporate-banking's shared schema otherwise requires,
            // which fits actually opening an account, not being
            // introduced to a bank.
            'consent-driven-banking-referrals' => [
                'questions' => [
                    ['key' => 'preferred_bank', 'label' => 'Preferred bank, if any', 'type' => 'text'],
                    ['key' => 'business_type', 'label' => 'Type of business', 'type' => 'text'],
                ],
                'required_documents' => [],
            ],
        ];

        $searchOverrides = [
            // 'digital-marketing' (this service's type) isn't in
            // ServiceType::DOMAIN_SEARCH_TYPE_SLUGS — without this
            // override the wizard would skip straight from catalog to
            // (now-empty, see above) questions with nowhere to actually
            // collect or check the domain being given away. This is the
            // service the whole search_override column was added for.
            '1-year-free-domain' => [
                'needs_domain_search' => true,
            ],

            // Opposite direction: 'domain-hosting' (this service's type,
            // after its rename+move — see ServiceSeeder) IS in
            // ServiceType::DOMAIN_SEARCH_TYPE_SLUGS by default, but this
            // service already asks its own inline domain_status question
            // above (I already have one / registering one as part of
            // this order) — the full domain-search/availability step on
            // top of that would just be double-asking. 'domain-name-
            // registration' and 'website-development' (same type, no
            // override here) deliberately keep the type's true default:
            // an actual domain purchase still needs the real
            // availability check, and a bespoke web build plausibly
            // still needs one too if the client has no domain yet.
            'standard-web-hosting' => [
                'needs_domain_search' => false,
            ],
            'basic-hosting' => [
                'needs_domain_search' => false,
            ],
            'standard-hosting' => [
                'needs_domain_search' => false,
            ],
            'business-hosting' => [
                'needs_domain_search' => false,
            ],
        ];

        foreach ($intakeOverrides as $slug => $schema) {
            $this->applyOverride($slug, ['intake_schema' => $schema]);
        }

        foreach ($searchOverrides as $slug => $schema) {
            $this->applyOverride($slug, ['search_override' => $schema]);
        }
    }

    /**
     * Deliberately NOT Service::where(...)->update([...]) — a mass
     * Builder::update() call bypasses Eloquent's attribute casting, so
     * the intake_schema/search_override array casts would never fire and
     * this would try to write a raw PHP array into a JSON column.
     * Fetching the model first and calling ->update() on the instance
     * goes through the casts correctly. A slug appearing in both
     * $intakeOverrides and $searchOverrides gets two separate ->update()
     * calls rather than one merged one — harmless (each only touches its
     * own column) and keeps the two concerns easy to read independently
     * above; no current entry needs both, but nothing here assumes that.
     */
    private function applyOverride(string $slug, array $attributes): void
    {
        Service::where('slug', $slug)->first()?->update($attributes);
    }
}
