<?php

namespace Database\Seeders;

use App\Models\ServiceType;
use Illuminate\Database\Seeder;

class ServiceTypeIntakeSchemaSeeder extends Seeder
{
    /**
     * Populates intake_schema for every ServiceType currently seeded by
     * ServiceTypeSeeder — must run after it (and after ServiceSeeder, so
     * the "which questions fit these services" mapping below reflects
     * real catalogue rows, not guesses at what a type might contain).
     *
     * Each schema was drafted from the actual service names/descriptions
     * under that type in ServiceSeeder — e.g. Branding's questions cover
     * logo/color/kit choices because Logo Design, Full Brand Kit, and
     * Social Media Kit are real rows under it, not because "branding"
     * suggested them generically.
     *
     * IMPORTANT: this OVERWRITES intake_schema on every run. If an admin
     * has since hand-edited a type's schema via the admin UI textarea,
     * re-running this seeder will discard that edit. Safe for initial
     * rollout / a fresh environment; not meant to be re-run casually
     * against a live admin-edited catalogue.
     */
    public function run(): void
    {
        $schemas = [
            'business-name' => [
                'questions' => [
                    ['key' => 'proposed_name_1', 'label' => 'Proposed business name (first choice)', 'type' => 'text'],
                    ['key' => 'proposed_name_2', 'label' => 'Proposed business name (second choice, optional)', 'type' => 'text'],
                    ['key' => 'nature_of_business', 'label' => 'Nature of business', 'type' => 'text'],
                    ['key' => 'business_address', 'label' => 'Proposed business address', 'type' => 'text'],
                    ['key' => 'proprietor_bvn', 'label' => "Proprietor's Bank Verification Number (BVN)", 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'valid_id', 'label' => "Valid means of identification (proprietor's) — NIN mandatory", 'required' => true],
                    ['type' => 'passport_photo', 'label' => 'Passport photograph', 'required' => true],
                    ['type' => 'signature', 'label' => "Scanned signature, on plain white paper (proprietor's)", 'required' => true],
                ],
            ],

            'private-limited-company' => [
                'questions' => [
                    ['key' => 'proposed_name_1', 'label' => 'Proposed company name (first choice)', 'type' => 'text'],
                    ['key' => 'proposed_name_2', 'label' => 'Proposed company name (second choice, optional)', 'type' => 'text'],
                    ['key' => 'nature_of_business', 'label' => 'Nature of business', 'type' => 'text'],
                    ['key' => 'share_capital', 'label' => 'Proposed share capital (₦, minimum ₦100,000)', 'type' => 'text'],
                    ['key' => 'director_count', 'label' => 'Number of directors', 'type' => 'text'],
                    ['key' => 'registered_address', 'label' => 'Proposed registered address', 'type' => 'text'],
                    ['key' => 'directors_bvn', 'label' => 'BVN for each director/shareholder', 'type' => 'textarea'],
                    ['key' => 'witness_details', 'label' => 'Witness name & occupation, for signing the incorporation documents', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'valid_id', 'label' => 'Valid means of identification (each director/shareholder) — NIN mandatory', 'required' => true],
                    ['type' => 'passport_photo', 'label' => 'Passport photograph (each director/shareholder)', 'required' => true],
                    ['type' => 'utility_bill', 'label' => 'Utility bill for registered address', 'required' => true],
                    ['type' => 'memart', 'label' => 'Memorandum & Articles of Association (MEMART), if you already have a draft — otherwise our team will prepare one', 'required' => false],
                    ['type' => 'signature', 'label' => 'Scanned signature, on plain white paper (each director/subscriber)', 'required' => true],
                ],
            ],

            'public-limited-company' => [
                'questions' => [
                    ['key' => 'proposed_name_1', 'label' => 'Proposed company name (first choice)', 'type' => 'text'],
                    ['key' => 'proposed_name_2', 'label' => 'Proposed company name (second choice, optional)', 'type' => 'text'],
                    ['key' => 'share_capital', 'label' => 'Proposed share capital (₦, minimum ₦2,000,000)', 'type' => 'text'],
                    ['key' => 'director_count', 'label' => 'Number of directors (minimum 2)', 'type' => 'text'],
                    ['key' => 'memorandum_objectives', 'label' => 'Principal objectives for the memorandum', 'type' => 'textarea'],
                    // PLCs must appoint a company secretary meeting CAMA
                    // s.332 criteria (ICAN/ANAN/ICSAN member or a lawyer)
                    // — unlike small private companies, this isn't optional.
                    ['key' => 'secretary_details', 'label' => "Company Secretary's name & professional qualification (ICAN/ANAN/ICSAN or legal practitioner)", 'type' => 'text'],
                    ['key' => 'directors_bvn', 'label' => 'BVN for each director', 'type' => 'textarea'],
                ],
                'required_documents' => [
                    ['type' => 'valid_id', 'label' => 'Valid means of identification (each director) — NIN mandatory', 'required' => true],
                    ['type' => 'passport_photo', 'label' => 'Passport photograph (each director)', 'required' => true],
                    ['type' => 'address_proof', 'label' => 'Proof of registered address', 'required' => true],
                    ['type' => 'memart', 'label' => 'Memorandum & Articles of Association (MEMART), if you already have a draft — otherwise our team will prepare one', 'required' => false],
                    ['type' => 'signature', 'label' => 'Scanned signature, on plain white paper (each director)', 'required' => true],
                ],
            ],

            'limited-liability-partnership' => [
                'questions' => [
                    ['key' => 'proposed_name_1', 'label' => 'Proposed LLP name (first choice)', 'type' => 'text'],
                    ['key' => 'proposed_name_2', 'label' => 'Proposed LLP name (second choice, optional)', 'type' => 'text'],
                    ['key' => 'nature_of_business', 'label' => 'Nature of business', 'type' => 'text'],
                    // CAMA 2020 s.747/748 — minimum 2 partners, minimum 2
                    // designated partners (at least 1 Nigeria-resident).
                    ['key' => 'designated_partners', 'label' => 'Designated partners — minimum 2, at least 1 resident in Nigeria (names)', 'type' => 'textarea'],
                    ['key' => 'partner_contributions', 'label' => "Each partner's capital contribution to the partnership", 'type' => 'textarea'],
                    ['key' => 'psc_details', 'label' => 'Person(s) with significant control — anyone with ≥5% interest/voting rights', 'type' => 'textarea'],
                    ['key' => 'registered_address', 'label' => 'Proposed registered address (head office)', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'valid_id', 'label' => 'Valid means of identification (each partner)', 'required' => true],
                    ['type' => 'passport_photo', 'label' => 'Passport photograph (each partner)', 'required' => true],
                    ['type' => 'partnership_agreement', 'label' => 'LLP partnership agreement, if one already exists — otherwise our team will draft one as part of this service', 'required' => false],
                ],
            ],

            'incorporated-trustees-ngo' => [
                'questions' => [
                    ['key' => 'proposed_name_1', 'label' => 'Proposed name (first choice)', 'type' => 'text'],
                    ['key' => 'proposed_name_2', 'label' => 'Proposed name (second choice, optional)', 'type' => 'text'],
                    ['key' => 'objectives', 'label' => "Organization's objectives", 'type' => 'textarea'],
                    ['key' => 'trustee_count', 'label' => 'Number of trustees (minimum 2)', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'valid_id', 'label' => 'Valid means of identification (each trustee)', 'required' => true],
                    ['type' => 'passport_photo', 'label' => 'Passport photograph (each trustee)', 'required' => true],
                    ['type' => 'address_proof', 'label' => "Evidence of organization's address", 'required' => true],
                    ['type' => 'constitution', 'label' => "The organization's constitution, if you already have one — otherwise our team will draft it as part of this service", 'required' => false],
                    ['type' => 'meeting_minutes', 'label' => 'Minutes of the meeting appointing trustees and resolving to register, signed by Chairman and Secretary', 'required' => true],
                    ['type' => 'trustee_declaration', 'label' => 'Sworn trustee declaration (Form IT4), deposed before a notary/Commissioner for Oaths, for each trustee', 'required' => true],
                    ['type' => 'newspaper_publication', 'label' => 'Newspaper publication of the registration notice, once available (28-day objection period)', 'required' => false],
                ],
            ],

            'trademark' => [
                'questions' => [
                    ['key' => 'mark_type', 'label' => 'Type of mark', 'type' => 'select', 'options' => ['Word mark', 'Logo mark', 'Combined word + logo']],
                    ['key' => 'mark_class', 'label' => 'Class of goods/services (Nice Classification)', 'type' => 'text'],
                    ['key' => 'mark_description', 'label' => 'Description of the mark', 'type' => 'textarea'],
                    ['key' => 'first_use_date', 'label' => 'Date first used in commerce, if applicable', 'type' => 'text'],
                    ['key' => 'applicant_type', 'label' => 'Applying as', 'type' => 'select', 'options' => ['Individual', 'Corporate entity']],
                    ['key' => 'applicant_details', 'label' => "Applicant's full name, nationality, and address", 'type' => 'textarea'],
                ],
                'required_documents' => [
                    ['type' => 'mark_specimen', 'label' => 'Logo/mark image file (min. 1200dpi, JPEG)', 'required' => true],
                    // Applicants can't file directly at the Trademarks
                    // Registry — filing is done through an accredited
                    // agent/legal practitioner, authorized via this.
                    // Not required for a plain availability search.
                    ['type' => 'power_of_attorney', 'label' => 'Power of Attorney authorizing our team to file on your behalf (needed for registration filing, not for a search only)', 'required' => false],
                    ['type' => 'cac_certificate', 'label' => "CAC certificate, if applying as a corporate entity", 'required' => false],
                    ['type' => 'proof_of_use', 'label' => 'Proof of prior use, if any', 'required' => false],
                ],
            ],

            'name-reservation' => [
                'questions' => [
                    ['key' => 'proposed_name_1', 'label' => 'Proposed name (first choice)', 'type' => 'text'],
                    ['key' => 'proposed_name_2', 'label' => 'Proposed name (second choice, optional)', 'type' => 'text'],
                    ['key' => 'nature_of_business', 'label' => 'Nature of business', 'type' => 'text'],
                ],
                'required_documents' => [],
            ],

            'tin-vat' => [
                'questions' => [
                    ['key' => 'entity_type', 'label' => 'Registering as', 'type' => 'select', 'options' => ['Individual', 'Registered company']],
                    ['key' => 'cac_number', 'label' => 'Existing CAC registration number, if any', 'type' => 'text'],
                    ['key' => 'business_address', 'label' => 'Business address for the FIRS record', 'type' => 'text'],
                    ['key' => 'bvn', 'label' => 'Bank Verification Number (BVN)', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'cac_certificate', 'label' => 'CAC certificate, if already registered', 'required' => false],
                    ['type' => 'valid_id', 'label' => 'Valid means of identification', 'required' => true],
                    ['type' => 'utility_bill', 'label' => 'Utility bill for the business address', 'required' => false],
                ],
            ],

            'branding' => [
                'questions' => [
                    ['key' => 'logo_type', 'label' => 'What kind of logo do you need?', 'type' => 'select', 'options' => ['Wordmark', 'Icon + text', 'Icon only', 'Not applicable — other branding item']],
                    ['key' => 'color_scheme', 'label' => 'Preferred color scheme', 'type' => 'text'],
                    ['key' => 'brand_personality', 'label' => 'How should the brand feel? (e.g. modern, playful, premium)', 'type' => 'text'],
                    ['key' => 'has_existing_assets', 'label' => 'Do you have existing brand materials to build on?', 'type' => 'select', 'options' => ['Yes', 'No']],
                ],
                'required_documents' => [
                    ['type' => 'brand_guidelines', 'label' => 'Existing brand guidelines, if any', 'required' => false],
                    ['type' => 'reference_images', 'label' => 'Reference images or inspiration', 'required' => false],
                ],
            ],

            // Split out of 'branding' — see ServiceSeeder's domain-hosting
            // block, ServiceType::DOMAIN_SEARCH_TYPE_SLUGS, and
            // ServiceIntakeSchemaOverridesSeeder's docblock. This is the
            // TYPE-level default: what a "Domain & Hosting" PACKAGE order
            // asks (Package::getIntakeQuestionsAttribute() always uses
            // its mapped ServiceType's schema, never a per-package
            // override), and what any of this type's four services falls
            // back to if it doesn't have its own override. In practice
            // every one of those four services DOES have its own
            // override (they're different enough — a domain purchase
            // needs none of this, hosting/email need plan/mailbox
            // questions, web design needs style questions — same
            // "type schema is the generic package-level default,
            // per-service overrides handle the specific services" split
            // already used for 'accounting'/'hr-operations'), so this
            // combined shape is really only ever seen by someone ordering
            // the whole bundle as a package.
            'domain-hosting' => [
                'questions' => [
                    ['key' => 'domain_status', 'label' => 'Domain status', 'type' => 'select', 'options' => ['I already have a domain', "I'm registering one as part of this order"]],
                    ['key' => 'hosting_plan', 'label' => 'Preferred hosting plan', 'type' => 'select', 'options' => ['Basic', 'Standard', 'Business']],
                    ['key' => 'pages_needed', 'label' => 'How many pages, roughly?', 'type' => 'text'],
                    ['key' => 'site_features', 'label' => 'What does the site need to do? (e.g. contact form, online store, bookings, blog)', 'type' => 'textarea'],
                    ['key' => 'content_ready', 'label' => 'Is your content (text, images) ready to go?', 'type' => 'select', 'options' => ['Yes', 'No — needs drafting']],
                    ['key' => 'email_accounts_needed', 'label' => 'How many email mailboxes do you need on this domain?', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'content_brief', 'label' => 'Content or reference brief, if you have one', 'required' => false],
                    ['type' => 'brand_assets', 'label' => 'Logo/brand assets, if available', 'required' => false],
                ],
            ],

            'virtual-address' => [
                'questions' => [
                    ['key' => 'plan', 'label' => 'Preferred plan', 'type' => 'select', 'options' => ['Monthly', 'Quarterly', 'Annual']],
                    ['key' => 'mail_forwarding', 'label' => 'Mail forwarding needed?', 'type' => 'select', 'options' => ['Yes', 'No']],
                    ['key' => 'preferred_location', 'label' => 'Preferred location/state', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'valid_id', 'label' => 'Valid means of identification', 'required' => true],
                    ['type' => 'address_proof', 'label' => 'Proof of current address', 'required' => true],
                ],
            ],

            'digital-marketing' => [
                'questions' => [
                    ['key' => 'channels', 'label' => 'Which channels do you need help with?', 'type' => 'text'],
                    ['key' => 'monthly_budget', 'label' => 'Approximate monthly budget (₦)', 'type' => 'text'],
                    ['key' => 'target_audience', 'label' => 'Who is your target audience?', 'type' => 'textarea'],
                    ['key' => 'existing_presence', 'label' => 'Existing website/social handles, if any', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'brand_assets', 'label' => 'Logo/brand assets, if available', 'required' => false],
                ],
            ],

            'address' => [
                'questions' => [
                    // Options mirror this type's actual services 1:1
                    // (ServiceSeeder's 'address' rows: Virtual Office,
                    // Registered Business Address, Digital Mailroom
                    // Service, Meeting Room, Mail Handling, Coworking
                    // Spaces) — 'Digital mailroom' was missing from this
                    // list even though the service itself exists.
                    ['key' => 'space_type', 'label' => 'What do you need?', 'type' => 'select', 'options' => ['Virtual office', 'Registered business address', 'Digital mailroom', 'Mail handling', 'Meeting room', 'Coworking space']],
                    ['key' => 'preferred_location', 'label' => 'Preferred location', 'type' => 'text'],
                    ['key' => 'usage_frequency', 'label' => 'Expected usage frequency', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'valid_id', 'label' => 'Valid means of identification', 'required' => true],
                    ['type' => 'cac_certificate', 'label' => 'Proof of business registration', 'required' => false],
                ],
            ],

            'hr-operations' => [
                'questions' => [
                    ['key' => 'hr_need', 'label' => 'What do you need help with?', 'type' => 'select', 'options' => ['Call answering', 'Virtual assistant', 'Employment contract template', 'Employee handbook', 'NDA template', 'Code of conduct template']],
                    ['key' => 'company_size', 'label' => 'Number of employees', 'type' => 'text'],
                    ['key' => 'industry', 'label' => 'Industry', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'letterhead', 'label' => 'Company letterhead, for branded templates', 'required' => false],
                ],
            ],

            'accounting' => [
                'questions' => [
                    ['key' => 'accounting_need', 'label' => 'What do you need?', 'type' => 'select', 'options' => ['Monthly bookkeeping', 'Ledger maintenance', 'Payroll & statutory deduction']],
                    ['key' => 'transaction_volume', 'label' => 'Approximate monthly transaction volume', 'type' => 'text'],
                    ['key' => 'employee_count', 'label' => 'Number of employees (for payroll)', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'bank_statements', 'label' => 'Recent bank statements, for bookkeeping', 'required' => false],
                    ['type' => 'payroll_list', 'label' => 'Current staff/payroll list', 'required' => false],
                ],
            ],

            'corporate-secretarial' => [
                'questions' => [
                    ['key' => 'secretarial_need', 'label' => 'What do you need?', 'type' => 'select', 'options' => ['Corporate structure alteration', 'Corporate seal', 'Change of directors/shareholders', 'Change of registered address']],
                    ['key' => 'cac_number', 'label' => 'Existing CAC registration number', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'cac_documents', 'label' => 'Current CAC certificate/MEMART', 'required' => true],
                    ['type' => 'board_resolution', 'label' => 'Board resolution authorizing the change, if applicable', 'required' => false],
                ],
            ],

            'tax-advisory-regularization' => [
                'questions' => [
                    ['key' => 'tin_number', 'label' => 'TIN, if you have one', 'type' => 'text'],
                    ['key' => 'outstanding_years', 'label' => 'Tax years needing clearance', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'cac_certificate', 'label' => 'CAC certificate, for tax profile verification', 'required' => false],
                    ['type' => 'tin_certificate', 'label' => 'TIN certificate, if available', 'required' => false],
                    ['type' => 'prior_filings', 'label' => 'Prior tax filings, if available', 'required' => false],
                ],
            ],

            'corporate-banking' => [
                'questions' => [
                    ['key' => 'preferred_bank', 'label' => 'Preferred bank, if any', 'type' => 'text'],
                    ['key' => 'business_type', 'label' => 'Type of business', 'type' => 'text'],
                    ['key' => 'signatories', 'label' => 'Names of the authorized account signatories', 'type' => 'textarea'],
                    ['key' => 'signing_mandate', 'label' => 'Signing mandate — can one signatory authorize alone, or must two sign jointly?', 'type' => 'select', 'options' => ['Single signatory', 'Two signatories jointly', 'Other']],
                    ['key' => 'directors_bvn', 'label' => 'BVN for each director/signatory', 'type' => 'textarea'],
                ],
                'required_documents' => [
                    ['type' => 'cac_certificate', 'label' => 'CAC certificate of incorporation', 'required' => true],
                    ['type' => 'memart', 'label' => 'Memorandum & Articles of Association (MEMART) / CAC status report', 'required' => true],
                    ['type' => 'tin_certificate', 'label' => "Company's TIN certificate", 'required' => true],
                    ['type' => 'board_resolution', 'label' => 'Board resolution authorizing the account and naming signatories, on company letterhead', 'required' => true],
                    ['type' => 'valid_id', 'label' => 'Valid means of identification (each director/signatory)', 'required' => true],
                    ['type' => 'passport_photo', 'label' => 'Passport photograph (each signatory)', 'required' => true],
                    ['type' => 'utility_bill', 'label' => 'Utility bill for the business address (within the last 3 months)', 'required' => true],
                ],
            ],

            'intellectual-property-protection' => [
                'questions' => [
                    ['key' => 'ip_type', 'label' => 'Type of protection needed', 'type' => 'select', 'options' => ['Trademark', 'Patent']],
                    ['key' => 'ip_description', 'label' => 'Description of the mark or invention', 'type' => 'textarea'],
                    ['key' => 'filing_jurisdiction', 'label' => 'Filing jurisdiction', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'mark_specimen', 'label' => 'Mark specimen (for trademark)', 'required' => false],
                    ['type' => 'technical_drawings', 'label' => 'Technical drawings/specs (for patent)', 'required' => false],
                    ['type' => 'power_of_attorney', 'label' => 'Power of Attorney authorizing our team to file on your behalf', 'required' => false],
                ],
            ],

            'data-protection-governance' => [
                'questions' => [
                    ['key' => 'data_processed', 'label' => 'What kind of personal data do you process?', 'type' => 'textarea'],
                    ['key' => 'compliance_status', 'label' => 'Current NDPA compliance status', 'type' => 'text'],
                    ['key' => 'data_subject_count', 'label' => 'Approximate number of data subjects', 'type' => 'text'],
                    // NDPC classifies registrants as Data Controllers/
                    // Processors of Major Importance (DCPMI) by data
                    // volume, sector, or sensitivity — this decides the
                    // registration tier and fee.
                    ['key' => 'entity_classification', 'label' => "Your organization's size", 'type' => 'select', 'options' => ['Small business (<40 staff & <₦50m turnover)', 'Regular data controller/processor', 'Major data controller/processor (DCPMI)', 'Not sure']],
                    ['key' => 'dpo_details', 'label' => "Data Protection Officer's name, address, and contact details", 'type' => 'textarea'],
                ],
                'required_documents' => [
                    ['type' => 'cac_certificate', 'label' => "CAC certificate, for the NDPC registration record", 'required' => true],
                    ['type' => 'privacy_policy', 'label' => 'Current privacy policy, if one exists', 'required' => false],
                ],
            ],

            'export-licence' => [
                'questions' => [
                    ['key' => 'export_product', 'label' => 'Product/commodity to export', 'type' => 'text'],
                    ['key' => 'target_markets', 'label' => 'Target export markets', 'type' => 'text'],
                    ['key' => 'registration_status', 'label' => 'Current registration status', 'type' => 'text'],
                    // NEPC requires the company's CAC object clause to
                    // specifically mention export — a common rejection
                    // reason when it's missing.
                    ['key' => 'export_clause_confirmed', 'label' => "Does your CAC Memorandum's object clause mention export?", 'type' => 'select', 'options' => ['Yes', 'No', 'Not sure']],
                ],
                'required_documents' => [
                    ['type' => 'cac_certificate', 'label' => 'CAC certificate', 'required' => true],
                    ['type' => 'tin_certificate', 'label' => 'TIN certificate', 'required' => true],
                    ['type' => 'product_specs', 'label' => 'Product samples/specifications, if applicable', 'required' => false],
                ],
            ],

            'free-trade-enterprise' => [
                'questions' => [
                    ['key' => 'intended_zone', 'label' => 'Intended free trade zone/location', 'type' => 'text'],
                    ['key' => 'business_activity', 'label' => 'Nature of business activity', 'type' => 'textarea'],
                    ['key' => 'investment_size', 'label' => 'Expected investment size (₦)', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'cac_certificate', 'label' => 'CAC certificate, if already registered outside the zone', 'required' => false],
                    // NEPZA's stated requirement alongside the application
                    // form — approval typically stalls without this.
                    ['type' => 'project_plan', 'label' => 'Project plan / feasibility study', 'required' => true],
                    ['type' => 'business_plan', 'label' => 'Business plan, if available', 'required' => false],
                ],
            ],

            'compliance-license-regulatory' => [
                'questions' => [
                    ['key' => 'license_needed', 'label' => 'Which license/permit do you need?', 'type' => 'select', 'options' => ['PENCOM employer registration', 'NUPRC permit', 'Other']],
                    ['key' => 'compliance_status', 'label' => 'Current compliance status', 'type' => 'text'],
                    ['key' => 'employee_count', 'label' => 'Number of employees (PENCOM registration applies to employers with 3+)', 'type' => 'text'],
                ],
                'required_documents' => [
                    ['type' => 'cac_certificate', 'label' => 'CAC certificate', 'required' => true],
                    ['type' => 'tin_certificate', 'label' => "Company's TIN certificate", 'required' => false],
                    ['type' => 'employee_list', 'label' => 'Certified list of employees with salary/contribution details, for PENCOM registration', 'required' => false],
                    ['type' => 'application_forms', 'label' => 'Relevant application forms, if already started', 'required' => false],
                ],
            ],
        ];

        foreach ($schemas as $slug => $schema) {
            ServiceType::where('slug', $slug)->update(['intake_schema' => $schema]);
        }
    }
}