<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Per-service intake forms taken from DASformation_Service_Form.docx and
 * (post-incorporation filings) Post_Incorporation_Form.docx.
 *
 * Writes `services.intake_schema` (questions + required_documents), which
 * overrides the ServiceType default for that one service — see
 * Service::getIntakeQuestionsAttribute().
 *
 * Besides the original text/textarea/select types, questions can now be:
 *   email | tel | date | number | checkbox | multiselect | group
 * and carry: required, help, placeholder, other (free-text "Other" choice),
 * show_if (conditional), prefill (user.name | user.email | user.phone |
 * proposed_name | proposed_domain) and section (heading). Every answer is
 * still stored as a plain string — see resources/js/lib/intake-questions.ts.
 *
 * Contact fields (name/email/phone) and the business name / domain the
 * client already searched are PRE-FILLED but stay editable.
 *
 * Keys are shared across forms where the question is the same (full_name,
 * email, phone, business_name, cac_rc_number ...) so the cart's
 * IntakeDedupe asks each only once when several services are bought together.
 *
 * Services are matched by slug (Str::slug of the catalogue name); a form
 * whose service isn't in the catalogue yet is skipped with a warning and
 * is applied the next time the seeder runs after the service exists.
 *
 * IMPORTANT: like ServiceTypeIntakeSchemaSeeder this OVERWRITES intake_schema
 * for the services listed here, discarding hand edits made in the admin UI.
 * Must run after ServicePhaseSeeder (which creates most of these services).
 */
class ServiceIntakeFormSeeder extends Seeder
{
    private const R = ['required' => true];

    private const CONTACT_METHODS = ['Email', 'Phone', 'WhatsApp'];

    private const YES_NO_UNSURE = ['Yes', 'No', 'Not sure'];

    public function run(): void
    {
        foreach ($this->forms() as $name => $schema) {
            $service = Service::where('slug', Str::slug($name))->first()
                ?? Service::where('name', $name)->first();

            if (! $service) {
                $this->command?->warn("ServiceIntakeFormSeeder: no service found for \"{$name}\" — skipped.");

                continue;
            }

            // Fetch-then-update so the intake_schema array cast fires
            // (same reason as ServiceIntakeSchemaOverridesSeeder::applyOverride()).
            $service->update(['intake_schema' => $schema]);
        }

        // Package intake (and the default for services of the same type).
        $forms = $this->forms();
        foreach ($this->typeForms() as $typeSlug => $formName) {
            ServiceType::where('slug', $typeSlug)->first()?->update(['intake_schema' => $forms[$formName]]);
        }
    }

    /**
     * Packages have no schema of their own — Package::getIntakeQuestionsAttribute()
     * borrows its mapped ServiceType's. So the service types a package can map
     * to get the matching new form as their schema too (this also becomes the
     * default for any other service of that type without its own form).
     * Types with no form in the Word document (private/public company, LLP,
     * NGO, branding, domain & hosting) are left as they were.
     *
     * @return array<string, string> service_types.slug => service form name
     */
    private function typeForms(): array
    {
        return [
            'business-name' => 'Business Name Registration Filing',
            'trademark' => 'Trademark Registration Filing',
            'name-reservation' => 'CAC Name Search & Reservation',
            'virtual-address' => 'Virtual Office Address',
            'digital-marketing' => 'Full Digital Marketing Package',
        ];
    }

    /* ------------------------------------------------------------------
     | Tiny DSL — keeps the forms below readable.
     |------------------------------------------------------------------ */

    private function q(string $key, string $label, string $type = 'text', array $extra = []): array
    {
        return ['key' => $key, 'label' => $label, 'type' => $type] + $extra;
    }

    private function t(string $key, string $label, array $x = []): array
    {
        return $this->q($key, $label, 'text', $x);
    }

    private function ta(string $key, string $label, array $x = []): array
    {
        return $this->q($key, $label, 'textarea', $x);
    }

    private function sel(string $key, string $label, array $options, array $x = []): array
    {
        return $this->q($key, $label, 'select', ['options' => $options] + $x);
    }

    private function ms(string $key, string $label, array $options, array $x = []): array
    {
        return $this->q($key, $label, 'multiselect', ['options' => $options] + $x);
    }

    private function chk(string $key, string $label, array $x = []): array
    {
        return $this->q($key, $label, 'checkbox', $x);
    }

    private function dt(string $key, string $label, array $x = []): array
    {
        return $this->q($key, $label, 'date', $x);
    }

    private function em(string $key, string $label, array $x = []): array
    {
        return $this->q($key, $label, 'email', $x);
    }

    private function ph(string $key, string $label, array $x = []): array
    {
        return $this->q($key, $label, 'tel', $x);
    }

    private function num(string $key, string $label, array $x = []): array
    {
        return $this->q($key, $label, 'number', $x);
    }

    private function grp(string $key, string $label, array $fields, array $x = []): array
    {
        return $this->q($key, $label, 'group', ['fields' => $fields] + $x);
    }

    /** A sub-field of a repeatable group. */
    private function gf(string $key, string $label, string $type = 'text', array $x = []): array
    {
        return ['key' => $key, 'label' => $label, 'type' => $type] + $x;
    }

    private function doc(string $type, string $label, bool $required = false): array
    {
        return ['type' => $type, 'label' => $label, 'required' => $required];
    }

    /** show_if: this question only appears when $key's answer equals $value. */
    private function when(string $key, string $value): array
    {
        return ['show_if' => ['key' => $key, 'equals' => $value]];
    }

    /** show_if: appears when $key's answer is (or includes) any of $values. */
    private function whenAny(string $key, array $values): array
    {
        return ['show_if' => ['key' => $key, 'in' => $values]];
    }

    /** Name / email / phone (pre-filled from the account, editable). */
    private function contact(string $nameLabel = 'Full name', ?string $section = 'Contact details', bool $withMethod = false): array
    {
        $fields = [
            $this->t('full_name', $nameLabel, self::R + ['prefill' => 'user.name'] + ($section ? ['section' => $section] : [])),
            $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
            $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
        ];

        if ($withMethod) {
            $fields[] = $this->preferredContact();
        }

        return $fields;
    }

    private function preferredContact(array $x = []): array
    {
        return $this->sel('preferred_contact', 'Preferred contact method', self::CONTACT_METHODS, $x);
    }

    /** Business / entity name (pre-filled from the name search) + CAC number. */
    private function entity(string $nameLabel = 'Business / entity name', bool $nameRequired = false, string $rcHelp = 'Write “Not yet registered” if you have no number yet'): array
    {
        return [
            $this->t('business_name', $nameLabel, ($nameRequired ? self::R : []) + ['prefill' => 'proposed_name']),
            $this->t('cac_rc_number', 'CAC registration number', ['help' => $rcHelp]),
        ];
    }

    private function declaration(string $text): array
    {
        return $this->chk('declaration', $text, self::R);
    }

    /** Standard "Word / PDF / both" delivery choice for the template services. */
    private function outputFormat(string $label = 'Preferred output'): array
    {
        return $this->sel('output_format', $label, ['Word', 'PDF', 'Both Word and PDF']);
    }

    private function monthlyBudget(string $key = 'ad_budget', bool $required = false): array
    {
        return $this->sel($key, 'Approximate monthly advertising budget', [
            'Under ₦50,000', '₦50,000–₦100,000', '₦100,000–₦250,000', '₦250,000–₦500,000', '₦500,000+', 'Not sure yet',
        ], ($required ? self::R : []) + ['help' => 'This is the ad spend, not the DAS Formation service fee.']);
    }

    /** Documents commonly asked for address / workspace services. */
    private function addressDocs(bool $certRequired = false): array
    {
        return [
            $this->doc('cac_certificate', 'CAC certificate or proof of entity registration', $certRequired),
            $this->doc('photo_id', 'Original photographic ID (Passport, NIN, Driver’s Licence, Voter’s Card)'),
            $this->doc('cac_forms', 'CAC 7, CAC 1.1 and CAC 2'),
            $this->doc('articles_of_association', 'Company Articles of Association'),
            $this->doc('utility_bill', 'Utility bill'),
            $this->doc('company_tin', 'Company TIN'),
            $this->doc('bank_reference', 'Reference from bank'),
        ];
    }

    /** One entry of "q" => ['questions' => [...], 'required_documents' => [...]]. */
    private function form(array $questions, array $docs = []): array
    {
        return ['questions' => array_values($questions), 'required_documents' => array_values($docs)];
    }

    private function forms(): array
    {
        $forms = array_merge(
            $this->incorporationForms(),
            $this->formationForms(),
            $this->ipForms(),
            $this->workspaceForms(),
            $this->mailroomForms(),
            $this->hrForms(),
            $this->accountingForms(),
            $this->complianceForms(),
            $this->postIncorporationForms(),
            $this->techForms(),
            $this->marketingForms(),
            $this->growthForms(),
            $this->exportForms(),
            $this->clientBriefForms(),
        );

        // DASformation-Client-Intake-Form.docx: add what the services written
        // from the other Word form were missing (timeline, contact, consent ...).
        $forms = $this->applyBriefAdditions($forms);

        // Older catalogue entries that are the same service as a Word-form
        // service: without their own schema they would inherit the Full
        // Digital Marketing Package form (and its required logo upload).
        $forms['Social Media Marketing'] = $forms['Social Media Management (Monthly)'];
        $forms['Search Engine Optimization'] = $forms['SEO Optimization (Monthly)'];
        $forms['Search Engine Marketing'] = $forms['Paid Advertising'];
        $forms['Professional Logo Design'] = $forms['Logo Design'];

        return $forms;
    }

    /* ------------------------------------------------------------------
     | COMPANY FORMATION
     |------------------------------------------------------------------ */

    private function formationForms(): array
    {
        $partnerFields = [
            $this->gf('name', 'Full legal name', 'text', self::R),
            $this->gf('email', 'Email address', 'email'),
            $this->gf('phone', 'Phone number', 'tel'),
            $this->gf('address', 'Residential address'),
            $this->gf('dob', 'Date of birth', 'date'),
            $this->gf('nationality', 'Nationality'),
        ];

        return [
            'CAC Name Search & Reservation' => $this->form([
                $this->sel('applicant_type', 'Applicant type', ['Individual', 'Existing business or company', 'Representative'], self::R + ['section' => 'Applicant']),
                ...$this->contact('Applicant full legal name', null, true),
                $this->sel('registration_type', 'Registration type being considered', ['Business name', 'Company (limited by shares)', 'Not sure — please advise'], self::R + ['section' => 'Name details']),
                $this->t('proposed_name_1', 'Proposed name option 1', self::R + ['prefill' => 'proposed_name']),
                $this->t('proposed_name_2', 'Proposed name option 2', ['help' => 'Optional but recommended']),
                $this->t('proposed_name_3', 'Proposed name option 3', ['help' => 'Optional']),
                $this->ta('business_description', 'Brief description of business activity'),
                $this->t('business_sector', 'Business sector / category'),
                $this->sel('previous_reservation', 'Previously submitted a name reservation?', self::YES_NO_UNSURE),
                $this->t('previous_reservation_outcome', 'Prior reference or outcome', $this->when('previous_reservation', 'Yes')),
                $this->declaration('I confirm the details are accurate and understand that name availability/reservation is subject to CAC review and applicable requirements.'),
            ], [
                $this->doc('valid_id', 'Government-issued identification (NIN)'),
            ]),

            'Business Name Registration Filing' => $this->form([
                $this->sel('applicant_type', 'Applicant type', ['Sole proprietor', 'Partnership', 'Representative'], self::R + ['section' => 'Applicant']),
                ...$this->contact('Applicant full legal name', null),
                $this->ta('residential_address', 'Residential address'),
                $this->dt('date_of_birth', 'Date of birth', ['help' => 'Collected only if required by the current CAC process']),
                $this->t('nationality', 'Nationality', ['help' => 'Collected only if required']),
                $this->t('proposed_business_name', 'Proposed business name', self::R + ['prefill' => 'proposed_name', 'section' => 'Business details']),
                $this->t('alternative_business_name', 'Alternative business name', ['help' => 'Recommended']),
                $this->ta('nature_of_business', 'Nature of business / activity', self::R),
                $this->ta('business_address', 'Business address'),
                $this->sel('commencement_status', 'Business commencement', ['Already commenced', 'Not yet commenced']),
                $this->dt('commencement_date', 'Business commencement date', $this->when('commencement_status', 'Already commenced')),
                $this->num('proprietor_count', 'Number of proprietors / partners'),
                $this->grp('additional_partners', 'Additional proprietor / partner details', $partnerFields, $this->whenAny('applicant_type', ['Partnership', 'Representative']) + [
                    'add_label' => 'Add another proprietor / partner',
                    'help' => 'Add every other proprietor or partner with their full particulars.',
                ]),
                $this->sel('name_reserved', 'Name search / reservation completed?', self::YES_NO_UNSURE, ['section' => 'Name reservation']),
                $this->t('name_reservation_reference', 'Name reservation reference', $this->when('name_reserved', 'Yes')),
                $this->preferredContact(),
                $this->declaration('I confirm that the information and documents are accurate and understand that registration is subject to CAC requirements and review.'),
            ], [
                $this->doc('valid_id', 'Valid identification for each proprietor/partner, as required by the current CAC process'),
                $this->doc('applicant_particulars', 'Applicant/proprietor particulars'),
                $this->doc('address_proof', 'Business address details or supporting evidence, if required'),
                $this->doc('name_reservation_confirmation', 'Name reservation confirmation/reference, if already obtained'),
                $this->doc('passport_photo', 'Passport photograph of each proprietor/partner'),
                $this->doc('signature', 'Signature'),
                $this->doc('additional_documents', 'Any additional documents specifically requested after review'),
            ]),

            'Corporate Seal' => $this->form([
                $this->sel('customer_type', 'Customer type', ['Individual', 'Business', 'Company', 'Representative'], self::R + ['section' => 'Customer']),
                $this->t('full_name', 'Contact person full name', self::R + ['prefill' => 'user.name']),
                $this->t('business_name', 'Business / company name', self::R + ['prefill' => 'proposed_name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('cac_rc_number', 'CAC registration number', ['help' => 'Write “Not yet registered” if you have no number yet']),
                $this->sel('entity_type', 'Entity type', ['Business name', 'Limited company', 'Other']),
                $this->sel('order_type', 'Order type', ['New order', 'Replacement', 'Additional seal', 'Other'], ['section' => 'Seal order']),
                $this->sel('seal_type', 'Seal type requested', ['Embossing seal', 'Rubber stamp', 'Other']),
                $this->num('quantity', 'Quantity'),
                $this->ta('seal_text', 'Text to appear on seal'),
                $this->ta('design_spec', 'Preferred design / specification'),
                $this->sel('delivery_preference', 'Delivery / collection preference', ['Delivery', 'Collection', 'To be confirmed'], ['section' => 'Delivery']),
                $this->ta('delivery_address', 'Delivery address', $this->when('delivery_preference', 'Delivery')),
                $this->dt('required_by', 'Required-by date', ['help' => 'Optional. Availability is not promised until confirmed.']),
                $this->ta('additional_instructions', 'Additional instructions'),
                $this->declaration('I am authorised to request this item on behalf of the named entity and confirm the submitted details are correct.'),
            ], [
                $this->doc('cac_certificate', 'CAC certificate or registration details'),
                $this->doc('logo_artwork', 'Logo/artwork or reference image for a specific design'),
                $this->doc('previous_seal', 'Previous seal image/details, if requesting a replacement and available'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | TRADEMARK & PATENT
     |------------------------------------------------------------------ */

    private function consentClause(string $key, string $nameKey, string $addressKey, string $subject, array $x = []): array
    {
        return [
            $this->t($nameKey, 'I/We (full name)', self::R + ['prefill' => 'user.name', 'section' => 'Consent clause'] + $x),
            $this->ta($addressKey, 'Of address', self::R + $x),
            $this->chk($key, "I/We hereby authorise/appoint DAS Formation of 13 Tranquil Court Estate, Abuja to act as our agent for registration of {$subject} and request that all notices, requisitions and communications relating thereto be sent to such agent at the above address.", self::R + $x),
        ];
    }

    private function trademarkFields(array $x = [], string $p = ''): array
    {
        return [
            $this->t("{$p}title", 'Title of trademark', self::R + $x + ['section' => 'Trademark details']),
            $this->ta("{$p}nature_of_business", 'Nature of business', self::R + $x),
            $this->sel("{$p}type", 'Trademark type', ['Local', 'Foreign'], self::R + $x),
            $this->t("{$p}company_name", 'Name of company', $x + ['prefill' => 'proposed_name']),
            $this->t("{$p}rc_number", 'RC number', $x),
            $this->t("{$p}country", 'Country', $x),
            $this->ph("{$p}phone", 'Phone', self::R + $x + ['prefill' => 'user.phone']),
            $this->em("{$p}email", 'Email', self::R + $x + ['prefill' => 'user.email']),
            $this->ta("{$p}address", 'Address', self::R + $x),
            ...$this->consentClause("{$p}consent", "{$p}consent_name", "{$p}consent_address", 'trademark', $x),
            $this->dt("{$p}consent_date", 'Date', $x),
        ];
    }

    private function patentFields(array $x = [], string $p = ''): array
    {
        return [
            $this->sel("{$p}registration_type", 'Registration type', ['Local', 'Foreign'], self::R + $x + ['section' => 'Patent details']),
            $this->t("{$p}title", 'Title of invention', self::R + $x),
            $this->ta("{$p}summary", 'Brief summary of invention', self::R + $x),
            $this->grp("{$p}applicants", 'Applicant’s details', [
                $this->gf('name', 'Applicant’s name', 'text', self::R),
                $this->gf('state', 'State'),
                $this->gf('city', 'City'),
                $this->gf('phone', 'Phone', 'tel'),
                $this->gf('email', 'Email', 'email'),
            ], $x + ['add_label' => '+ Add applicant', 'min_entries' => 1]),
            $this->grp("{$p}inventors", 'Inventor’s details', [
                $this->gf('name', 'Inventor’s name', 'text', self::R),
                $this->gf('nationality', 'Nationality'),
                $this->gf('state', 'State'),
                $this->gf('city', 'City'),
                $this->gf('phone', 'Phone', 'tel'),
                $this->gf('email', 'Email', 'email'),
            ], $x + ['add_label' => '+ Add inventor', 'min_entries' => 1]),
            ...$this->consentClause("{$p}consent", "{$p}consent_name", "{$p}consent_address", 'patent', $x),
            $this->dt("{$p}consent_date", 'Date', $x),
        ];
    }

    private function ipForms(): array
    {
        return [
            'Trademark Registration Filing' => $this->form($this->trademarkFields(), [
                $this->doc('mark_specimen', 'Logo / mark / representation you want to trademark'),
                $this->doc('signature', 'Signature'),
            ]),

            // One service covering both filings: the client picks which, and
            // only that branch's questions appear.
            'Trademarks & Patents' => $this->form([
                $this->sel('ip_category', 'What do you want to protect?', ['Trademark', 'Patent'], self::R),
                ...$this->trademarkFields($this->when('ip_category', 'Trademark'), 'tm_'),
                ...$this->patentFields($this->when('ip_category', 'Patent'), 'pt_'),
            ], [
                $this->doc('mark_specimen', 'Trademark: logo / mark / representation you want to trademark'),
                $this->doc('patent_specification', 'Patent: claim / specification of invention'),
                $this->doc('signature', 'Signature'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | WORKSPACE & OFFICE SOLUTIONS
     |------------------------------------------------------------------ */

    private function workspaceForms(): array
    {
        $applicantTypes = ['Individual', 'Business name', 'Limited company', 'Other entity', 'Representative'];
        $mailHandling = ['Notify', 'Scan and email', 'Collection', 'Forwarding'];
        $durations = ['1 month', '3 months', '6 months', '12 months', 'Other / to be agreed'];

        return [
            // Form 1 — Virtual Registered Office Address
            'Virtual Office Address' => $this->form([
                $this->sel('applicant_type', 'Applicant type', $applicantTypes, self::R + ['section' => 'Applicant']),
                $this->t('full_name', 'Applicant / contact person full name', self::R + ['prefill' => 'user.name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('business_name', 'Business / entity name', self::R + ['prefill' => 'proposed_name', 'help' => 'Use the proposed name if not yet registered', 'section' => 'Business']),
                $this->t('cac_rc_number', 'CAC registration number', ['help' => 'Write “Not yet registered” or “Not applicable” if none']),
                $this->ta('business_activity', 'Business activity'),
                $this->sel('registration_status', 'Registration status', ['Registered', 'In progress', 'Not yet registered']),
                $this->ms('intended_use', 'Intended use', ['Registered office', 'Business correspondence', 'Mail receiving'], ['other' => true, 'section' => 'Service', 'help' => 'Only options included in your package apply.']),
                $this->dt('start_date', 'Requested start date'),
                $this->sel('service_duration', 'Service duration', $durations),
                $this->sel('mail_handling_required', 'Mail handling required?', ['Yes', 'No', 'Need details']),
                $this->ms('mail_handling_preference', 'Mail handling preference', $mailHandling, [
                    'help' => 'Only options we offer apply; any extra fees are disclosed before you pay.',
                ] + $this->when('mail_handling_required', 'Yes')),
                $this->grp('authorised_contacts', 'Authorised contact', [
                    $this->gf('name', 'Full name', 'text', self::R),
                    $this->gf('phone', 'Phone', 'tel'),
                    $this->gf('email', 'Email', 'email'),
                ], ['add_label' => 'Add another authorised contact', 'help' => 'People authorised to receive updates or collect mail.']),
                $this->ta('additional_requirements', 'Additional requirements'),
                $this->chk('terms_acknowledgement', 'I have read and accept the terms covering permitted use, mail handling, renewal, cancellation and restrictions.', self::R),
            ], $this->addressDocs()),

            // Form 2 — Physical Business Address
            'Registered Business Address' => $this->form([
                $this->t('full_name', 'Contact person full name', self::R + ['prefill' => 'user.name', 'section' => 'Contact details']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('business_name', 'Business / entity name', self::R + ['prefill' => 'proposed_name', 'help' => 'Use the proposed name if not yet registered', 'section' => 'Business']),
                $this->t('cac_rc_number', 'CAC registration number', ['help' => 'Write “Not yet registered” or “Not applicable” if none']),
                $this->ta('business_activity', 'Business activity'),
                $this->sel('address_purpose', 'Purpose of address', ['Correspondence', 'Registration', 'Client-facing premises', 'Dedicated workspace'], ['other' => true, 'section' => 'Address needs']),
                $this->t('preferred_area', 'Preferred city or area'),
                $this->sel('address_use', 'Address-use requirement', ['Address only', 'Occasional access', 'Regular access', 'Dedicated premises', 'Not sure']),
                $this->dt('start_date', 'Expected start date'),
                $this->sel('service_duration', 'Required duration', $durations),
                $this->sel('expected_visits', 'Expected visits', ['Never', 'Occasional', 'Weekly', 'Daily', 'Not sure']),
                $this->ta('visitor_requirements', 'Staff or visitor requirements', ['help' => 'Number and details, if relevant']),
                $this->sel('mail_handling_needs', 'Mail handling needs', ['None', 'Notification', 'Collection', 'Forwarding'], ['other' => true]),
                $this->ta('additional_requirements', 'Additional requirements'),
                $this->chk('terms_acknowledgement', 'I accept the terms covering the agreed use, access, term and restrictions.', self::R),
            ], $this->addressDocs(false)),

            'Coworking Spaces' => $this->form([
                $this->t('full_name', 'Customer / contact person full name', self::R + ['prefill' => 'user.name', 'section' => 'Contact details']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('business_name', 'Business / team name', ['prefill' => 'proposed_name', 'help' => 'Optional']),
                $this->t('preferred_location', 'Preferred location', self::R + ['section' => 'Booking']),
                $this->sel('booking_type', 'Booking type', ['Day pass', 'Part-time', 'Monthly', 'Team package'], ['other' => true]),
                $this->dt('start_date', 'Preferred start date'),
                $this->t('end_or_duration', 'End date or duration'),
                $this->num('people_count', 'Number of people'),
                $this->ms('preferred_days', 'Preferred days', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
                $this->sel('preferred_time', 'Preferred time', ['Morning', 'Afternoon', 'Full day'], ['other' => true, 'help' => 'Must match the actual opening hours.']),
                $this->sel('workspace_preference', 'Workspace preference', ['Hot desk', 'Dedicated desk', 'Private space', 'Not sure']),
                $this->ms('facilities', 'Facilities required', ['Wi-Fi', 'Power', 'Printing', 'Lockers'], ['other' => true]),
                $this->ta('accessibility', 'Accessibility or special requirements', ['help' => 'Optional']),
                $this->ta('additional_notes', 'Additional notes', ['help' => 'Optional']),
                $this->chk('terms_acknowledgement', 'I accept the booking terms covering access hours, cancellation policy and usage limits.', self::R),
            ], $this->addressDocs(false)),

            'Meeting Room' => $this->form([
                $this->t('full_name', 'Booking contact full name', self::R + ['prefill' => 'user.name', 'section' => 'Contact details']),
                $this->t('business_name', 'Organisation / business name', ['prefill' => 'proposed_name', 'help' => 'Optional']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('preferred_location', 'Preferred location', self::R + ['section' => 'Meeting']),
                $this->dt('meeting_date', 'Meeting date', self::R),
                $this->q('start_time', 'Start time', 'text', ['placeholder' => 'e.g. 10:00 AM']),
                $this->t('end_or_duration', 'End time or duration', ['placeholder' => 'e.g. 12:00 PM or 2 hours']),
                $this->num('attendees', 'Number of attendees'),
                $this->sel('meeting_type', 'Meeting type', ['Client meeting', 'Interview', 'Training', 'Presentation', 'Workshop'], ['other' => true]),
                $this->sel('room_setup', 'Room setup', ['Boardroom', 'Classroom', 'Theatre', 'U-shape', 'Not sure']),
                $this->ms('facilities', 'Facilities required', ['Screen/projector', 'Video conferencing', 'Whiteboard', 'Wi-Fi', 'Refreshments'], ['other' => true]),
                $this->sel('catering', 'Catering required?', ['Yes', 'No', 'To be confirmed']),
                $this->ta('accessibility', 'Accessibility requirements', ['help' => 'Optional']),
                $this->ta('setup_notes', 'Setup / timing notes'),
                $this->sel('billing_type', 'Billing details', ['Individual', 'Business'], ['section' => 'Billing']),
                $this->ta('invoice_details', 'Invoice details', ['help' => 'If an invoice is needed'] + $this->when('billing_type', 'Business')),
                $this->chk('terms_acknowledgement', 'I accept the booking terms.', self::R),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | MAILROOM & COMMUNICATION SERVICES
     |------------------------------------------------------------------ */

    private function mailroomForms(): array
    {
        $customerTypes = ['Individual', 'Business', 'Company', 'Representative'];

        return [
            'Mail Forwarding' => $this->form([
                $this->sel('customer_type', 'Customer type', $customerTypes, self::R + ['section' => 'Customer']),
                ...$this->contact('Full name', null),
                ...$this->entity('Business / entity name'),
                $this->sel('verification_status', 'Verification status', ['New customer', 'Existing verified customer']),
                $this->ta('collection_address', 'Current mail collection address', ['section' => 'Forwarding']),
                $this->t('recipient_name', 'Forwarding recipient name', self::R),
                $this->ta('forwarding_address', 'Forwarding destination (full address)', self::R),
                $this->t('forwarding_country', 'Country', ['help' => 'Required for international dispatch']),
                $this->t('recipient_contact', 'Recipient contact details', ['help' => 'Only what is needed for dispatch']),
                $this->sel('forwarding_frequency', 'Forwarding frequency', ['On request', 'Weekly', 'Monthly'], ['other' => true]),
                $this->sel('dispatch_model', 'Dispatch model', ['Customer-arranged courier', 'DASformation-arranged third-party courier'], ['other' => true, 'help' => 'Other options are subject to approval.']),
                $this->ms('item_types', 'Expected item types', ['Letters', 'Documents', 'Parcels'], ['other' => true]),
                $this->ta('special_handling', 'Special handling instructions', ['help' => 'Optional']),
                $this->chk('authorisation', 'I confirm I may instruct forwarding of this mail and authorise the necessary use of the recipient details.', self::R + ['section' => 'Authorisation']),
                $this->chk('terms_acknowledgement', 'I accept the terms on fees, prohibited items, delivery estimates, liability and the complaint process.', self::R),
            ], [
                $this->doc('identity_evidence', 'Identity / business evidence'),
                $this->doc('proof_of_authority', 'Proof of authority to act for an entity or another person'),
                $this->doc('utility_bill', 'Proof of address (utility bill)'),
                $this->doc('customs_declaration', 'Recipient/address and customs declarations required by the chosen carrier or international route'),
            ]),

            'Mail Handling' => $this->form([
                $this->sel('customer_type', 'Customer type', $customerTypes, self::R + ['section' => 'Customer']),
                ...$this->contact('Full name', null),
                ...$this->entity('Business / entity name'),
                $this->t('service_location', 'Service location', self::R + ['help' => 'Choose from our actual locations', 'section' => 'Mail handling']),
                $this->t('mail_recipient_name', 'Mail recipient name', self::R + ['help' => 'Exact person/entity name expected on items']),
                $this->grp('authorised_collectors', 'Authorised collector', [
                    $this->gf('name', 'Full name', 'text', self::R),
                    $this->gf('phone', 'Phone', 'tel'),
                    $this->gf('email', 'Email', 'email'),
                    $this->gf('authority', 'Authority / relationship'),
                ], ['add_label' => 'Add another collector']),
                $this->ms('services_required', 'Services required', ['Receive / log', 'Notify', 'Store', 'Collection', 'Scan / send', 'Forward'], ['help' => 'Only approved options apply.']),
                $this->ms('item_types', 'Permitted item types', ['Letters', 'Documents', 'Parcels'], ['other' => true]),
                $this->t('expected_volume', 'Approximate volume'),
                $this->ms('notification_preference', 'Notification preference', ['Email', 'SMS', 'Phone', 'WhatsApp'], ['help' => 'WhatsApp / SMS only where supported.']),
                $this->t('storage_preference', 'Storage / collection preference', ['help' => 'Choose within our published limits']),
                $this->sel('opening_authority', 'Do you authorise us to open and scan mail?', ['No — do not open or scan', 'Yes — open and scan on arrival', 'Only on my instruction'], ['help' => 'Defaults to no opening or scanning without your authority.']),
                $this->ta('special_handling', 'Special handling', ['help' => 'Optional']),
                $this->chk('terms_acknowledgement', 'I accept the terms and privacy notice for mail handling.', self::R),
            ], [
                $this->doc('identity_evidence', 'Identity or entity verification evidence'),
                $this->doc('written_authority', 'Written authority for representatives'),
                $this->doc('collector_id', 'Proportionate identity check of a person collecting mail'),
            ]),

            'Call Answering Services' => $this->form([
                ...$this->contact('Contact person', 'Business and contact person'),
                $this->t('business_name', 'Business name', self::R + ['prefill' => 'proposed_name']),
                $this->t('website', 'Website'),
                $this->dt('start_date', 'Service start date', ['section' => 'Service']),
                $this->t('service_term', 'Requested duration'),
                $this->t('phone_routing', 'Business line / forwarding number', ['help' => 'Never share carrier passwords']),
                $this->ta('hours_and_holidays', 'Hours and holidays', ['help' => 'Days, opening/closing hours and out-of-hours instructions']),
                $this->t('call_volume', 'Expected call volume', ['help' => 'Calls per day/week/month and typical duration']),
                $this->ms('call_types', 'Call types', ['General enquiry', 'Existing customer', 'Sales', 'Appointment', 'Complaint'], ['other' => true]),
                $this->ta('greeting_and_faqs', 'Approved greeting and FAQs', ['help' => 'Exact greeting, pronunciation and approved answers (upload scripts below)']),
                $this->grp('escalation_contacts', 'Escalation contact', [
                    $this->gf('name', 'Name', 'text', self::R),
                    $this->gf('phone', 'Phone', 'tel'),
                    $this->gf('method', 'Approved method', 'select', ['options' => ['Phone', 'SMS', 'Email', 'WhatsApp']]),
                    $this->gf('response', 'Response expectation'),
                ], ['add_label' => 'Add backup contact', 'help' => 'Primary and backup contact']),
                $this->ms('permitted_actions', 'Permitted actions', ['Take message', 'Transfer', 'Book appointment', 'Collect enquiry'], ['other' => true]),
                $this->ta('restricted_topics', 'Restricted topics', ['help' => 'Pricing commitments, refunds, legal/medical/financial advice, account access or anything that must be escalated']),
                $this->sel('call_recording', 'Call recording', ['Yes', 'No'], ['help' => 'If yes, purpose, notice, lawful basis/consent, access and retention must be documented before activation.']),
                $this->ta('recording_details', 'Recording purpose, notice and retention', $this->when('call_recording', 'Yes')),
                $this->ta('minimum_data', 'Minimum customer data to collect', ['help' => 'Only the fields necessary for your service']),
                $this->chk('authority_and_terms', 'I have authority to instruct this service and accept the terms and privacy notice.', self::R),
            ], [
                $this->doc('call_script', 'Approved script, FAQs and escalation matrix'),
                $this->doc('written_authority', 'Written authority to answer calls on the client’s behalf'),
                $this->doc('recording_notice', 'Approved recording notice and process, if calls will be recorded'),
            ]),

            'Virtual Personal Assistant' => $this->form([
                ...$this->contact('Full name', 'Customer details'),
                ...$this->entity('Business / entity name'),
                $this->ta('business_activity', 'Business activity', self::R),
                $this->t('time_zone', 'Time zone', self::R),
                $this->ms('tasks_requested', 'Tasks requested', ['Calendar', 'Inbox triage', 'Research', 'Data entry', 'Customer enquiries', 'Travel', 'Document preparation'], ['other' => true, 'section' => 'Work required']),
                $this->t('hours_and_schedule', 'Estimated hours and schedule', ['help' => 'Hours per week/month, days and response windows']),
                $this->dt('start_date', 'Start date'),
                $this->t('service_term', 'Duration / term'),
                $this->t('systems_involved', 'Systems involved', ['help' => 'Platform names only — never passwords or secret keys']),
                $this->sel('access_method', 'Access method', ['Delegated user', 'Role-based access', 'Approved secure platform', 'To be agreed']),
                $this->ta('approval_limits', 'Authority and approval limits', ['help' => 'Tasks allowed without approval; decisions reserved for you']),
                $this->ms('information_types', 'Information types handled', ['Contact data', 'Business records', 'Employee data', 'Customer records'], ['other' => true, 'help' => 'Flag any sensitive data.']),
                $this->ms('communication_channels', 'Communication channels', ['Email', 'Phone', 'Project tool'], ['other' => true]),
                $this->ta('escalation', 'Escalation and service expectations', ['help' => 'Primary/backup contacts, urgency and response times']),
                $this->sel('nda', 'NDA / confidentiality requirements', ['Required', 'Not required', 'To discuss']),
                $this->chk('data_processing_terms', 'I accept the data processing terms and service terms.', self::R),
            ], [
                $this->doc('business_verification', 'Business verification'),
                $this->doc('task_list', 'Task list, SOPs and templates (remove unnecessary personal data)'),
                $this->doc('delegated_authority', 'Written authorisation for delegated access and communications on your behalf'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | HR & COMPLIANCE TEMPLATES
     |------------------------------------------------------------------ */

    private function hrForms(): array
    {
        $headcount = ['1–5', '6–10', '11–50', '51–200', '201–500', '500+'];

        return [
            'Standardized Employment Contract Template' => $this->form([
                ...$this->contact('Customer full name', 'Customer'),
                $this->t('business_name', 'Business / employer name', self::R + ['prefill' => 'proposed_name']),
                $this->t('employer_jurisdiction', 'Employer jurisdiction', ['help' => 'Country and state where the employee will work']),
                $this->sel('employer_entity_type', 'Employer entity type', ['Business name', 'Limited company'], ['other' => true]),
                $this->sel('contract_purpose', 'Contract purpose', ['New hire', 'Replacement', 'Update', 'General template'], ['section' => 'Contract']),
                $this->sel('employment_arrangement', 'Employment arrangement', ['Full-time', 'Part-time', 'Fixed-term', 'Probationary'], ['other' => true]),
                $this->t('job_title', 'Role / job title'),
                $this->sel('work_mode', 'Job location / remote status', ['On-site', 'Hybrid', 'Remote']),
                $this->t('job_location', 'Job location'),
                $this->dt('start_date', 'Start date'),
                $this->sel('term_type', 'Term', ['Indefinite', 'Fixed term']),
                $this->t('working_hours', 'Working hours / days'),
                $this->sel('pay_structure', 'Pay structure', ['Salary', 'Hourly'], ['other' => true, 'help' => 'Amount and frequency only if you want the contract tailored.']),
                $this->t('pay_details', 'Pay amount and frequency', ['help' => 'Only if tailoring']),
                $this->ta('probation_notice', 'Probation and notice preferences', ['help' => 'Subject to review']),
                $this->ta('benefits', 'Benefits / leave / allowances', ['help' => 'If tailoring']),
                $this->ms('restrictive_terms', 'Confidentiality / IP / restrictive terms to discuss', ['Confidentiality', 'Intellectual property', 'Non-compete', 'Non-solicitation'], ['help' => 'Not automatically included.']),
                $this->outputFormat('Output format'),
                $this->ta('additional_instructions', 'Additional instructions'),
                $this->chk('acknowledgement', 'I understand the document may need professional review and must be checked against my circumstances.', self::R),
            ], [
                $this->doc('existing_contract', 'Existing employment contract or HR policy, if requesting an update'),
                $this->doc('job_description', 'Job description or offer letter, if tailoring to a specific role'),
            ]),

            'Employee Handbooks' => $this->form([
                $this->t('full_name', 'Contact name', self::R + ['prefill' => 'user.name', 'section' => 'Contact']),
                $this->t('business_name', 'Business name', self::R + ['prefill' => 'proposed_name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('operations_location', 'Country / state of operations', ['section' => 'Business']),
                $this->t('business_activity', 'Industry / business activity'),
                $this->sel('headcount', 'Approximate employee headcount', $headcount),
                $this->sel('work_model', 'Work model', ['On-site', 'Remote', 'Hybrid', 'Shift-based']),
                $this->ms('employee_categories', 'Employee categories', ['Permanent', 'Contract', 'Casual', 'Interns'], ['other' => true]),
                $this->sel('existing_handbook', 'Existing handbook?', ['No — new handbook', 'Yes — update it'], ['section' => 'Handbook']),
                $this->ms('policies_needed', 'Policies needed', ['Conduct', 'Attendance', 'Leave', 'Grievance', 'Discipline', 'Anti-harassment', 'IT and data', 'Health & safety', 'Remote work'], ['other' => true]),
                $this->ta('working_hours', 'Working hours / shift arrangements'),
                $this->ta('leave_benefits', 'Leave and benefit practices', ['help' => 'If tailoring']),
                $this->t('reporting_contacts', 'Reporting / disciplinary contacts', ['help' => 'A role or department — not necessarily named individuals']),
                $this->sel('tone', 'Tone and branding', ['Formal', 'Approachable'], ['other' => true, 'help' => 'Logo is optional']),
                $this->sel('output_format', 'Preferred delivery format', ['Editable Word', 'PDF', 'Both Word and PDF']),
                $this->dt('deadline', 'Deadline', ['help' => 'Preferred date, not guaranteed']),
                $this->ta('special_instructions', 'Special instructions'),
                $this->chk('acknowledgement', 'I understand handbook policies require employer review and appropriate local legal checks.', self::R),
            ], [
                $this->doc('current_handbook', 'Current employee handbook or HR policies, if updating'),
                $this->doc('logo_guidelines', 'Company logo / brand guidelines, if a branded version is included'),
                $this->doc('org_structure', 'Organisational structure or policy list, if relevant'),
            ]),

            'Non-Disclosure Agreement Template' => $this->form([
                ...$this->contact('Customer / requesting party name', 'Customer'),
                $this->t('business_name', 'Business / entity name', ['prefill' => 'proposed_name']),
                $this->t('jurisdiction', 'Jurisdiction / governing law preference', ['help' => 'Country/state — subject to professional review', 'section' => 'Agreement']),
                $this->sel('nda_relationship', 'NDA relationship', ['Employer–employee', 'Company–contractor', 'Business–business'], ['other' => true]),
                $this->sel('nda_type', 'NDA type', ['One-way', 'Mutual', 'Unsure']),
                $this->sel('disclosure_purpose', 'Purpose of disclosure', ['Business discussions', 'Employment', 'Vendor engagement'], ['other' => true]),
                $this->ta('parties', 'Disclosing and receiving parties', ['help' => 'Names or placeholders']),
                $this->ta('confidential_categories', 'Categories of confidential information'),
                $this->t('confidentiality_period', 'Desired confidentiality period', ['help' => 'Or write “unsure”']),
                $this->ta('exclusions', 'Permitted disclosure / exclusions', ['help' => 'If tailoring']),
                $this->sel('return_or_destruction', 'Return or destruction of information', ['Return', 'Destruction', 'Either', 'Unsure']),
                $this->sel('ip_concerns', 'Intellectual property concerns', self::YES_NO_UNSURE),
                $this->outputFormat(),
                $this->ta('other_requirements', 'Other requirements'),
                $this->chk('acknowledgement', 'I understand an NDA’s suitability and enforceability depend on context and applicable law.', self::R),
            ], [
                $this->doc('existing_nda', 'Existing NDA for revision, if any'),
                $this->doc('project_summary', 'Scope of the proposed relationship or project summary'),
            ]),

            'Staff Code of Conduct Templates' => $this->form([
                $this->t('full_name', 'Contact person', self::R + ['prefill' => 'user.name', 'section' => 'Contact']),
                $this->t('business_name', 'Business name', self::R + ['prefill' => 'proposed_name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('business_activity', 'Industry / business activity', ['section' => 'Business']),
                $this->t('operations_location', 'Country / state of operations'),
                $this->sel('workforce_size', 'Approximate workforce size', $headcount),
                $this->sel('code_for', 'Code intended for', ['All staff', 'Office staff', 'Field staff', 'Management'], ['other' => true, 'section' => 'Code of conduct']),
                $this->sel('template_type', 'Template type', ['Generic', 'Branded', 'Tailored']),
                $this->ms('conduct_topics', 'Conduct topics', ['Professional behaviour', 'Conflicts of interest', 'Confidentiality', 'Attendance', 'Anti-harassment', 'Gifts', 'Social media', 'Safeguarding'], ['other' => true]),
                $this->sel('reporting_approach', 'Reporting and disciplinary approach', ['Existing procedure', 'Need placeholders', 'Request tailoring']),
                $this->sel('branding_required', 'Branding required?', ['Yes', 'No']),
                $this->outputFormat('Output format'),
                $this->ta('additional_notes', 'Additional notes'),
                $this->chk('acknowledgement', 'I understand the employer must review and approve policies before implementation.', self::R),
            ], [
                $this->doc('existing_code', 'Existing code or related HR policies, if requesting a revision'),
                $this->doc('logo', 'Logo, if branding is offered'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | ACCOUNTING & PAYROLL
     |------------------------------------------------------------------ */

    private function accountingForms(): array
    {
        $amounts = ['Under ₦50,000', '₦50,000–₦100,000', '₦100,000–₦250,000', '₦250,000–₦500,000', '₦500,000+'];

        return [
            'Monthly Bookkeeping' => $this->form([
                $this->sel('accounting_history', 'Have accounts / bookkeeping been prepared before?', ['Yes', 'No', 'Partly', 'Not sure'], ['section' => 'Accounting history']),
                $this->t('last_completed_period', 'Last completed period', ['help' => 'Month/year or financial period, and who prepared it if known']),
                $this->t('year_end', 'Accounting year-end', ['help' => 'Day and month, or “not established / not sure”']),
                $this->sel('period_requested', 'Period requested', ['One month', '12 months', 'Specific dates', 'Catch-up of prior periods']),
                $this->sel('records_status', 'Records status', ['Up to date', 'Partly up to date', 'Behind', 'No records yet']),
                $this->ta('transaction_volume', 'Estimated monthly transaction volume', ['help' => 'Bank transactions, sales invoices and purchase/expense records']),
                $this->ms('income_sources', 'Income sources', ['Sales', 'Services', 'Online sales', 'Grants', 'Rental'], ['other' => true]),
                $this->ta('bank_channels', 'Bank and payment channels', ['help' => 'Number of business bank accounts and payment platforms — never login credentials']),
                $this->sel('vat_status', 'VAT status', ['Registered', 'Not registered', 'Unsure', 'Application in progress']),
                $this->sel('payroll_status', 'Do you pay employees?', ['Yes', 'No']),
                $this->num('employee_count', 'Number of employees', $this->when('payroll_status', 'Yes')),
                $this->sel('inventory_assets_loans', 'Inventory / assets / loans', self::YES_NO_UNSURE),
                $this->ta('inventory_assets_details', 'Brief description', $this->when('inventory_assets_loans', 'Yes')),
                $this->sel('accounting_software', 'Accounting software', ['Software', 'Spreadsheet', 'Paper records', 'None'], ['other' => true]),
                $this->ta('previous_filings', 'Previous filings', ['help' => 'Annual accounts / tax returns / VAT returns filed? Which periods, and what remains outstanding?']),
                $this->ms('known_issues', 'Known issues', ['Missing records', 'Unreconciled accounts', 'Tax notice', 'Penalties', 'Audit', 'None', 'Not sure']),
                $this->ms('deliverables', 'Requested deliverables', ['Monthly income and expense summary', 'Bank reconciliation', 'Management accounts', 'VAT support', 'Year-end pack'], ['other' => true, 'help' => 'Subject to your package.']),
                $this->t('deadline_and_reason', 'Deadline and reason'),
                $this->chk('declaration', 'I confirm the information supplied is accurate to the best of my knowledge and that I will only provide records I am authorised to share.', self::R),
            ], [
                $this->doc('bank_statements', 'Bank statements for the agreed period (redact unrelated personal transactions)'),
                $this->doc('invoices_receipts', 'Sales invoices/receipts and purchase/expense invoices/receipts'),
                $this->doc('prior_books', 'Prior bookkeeping files, trial balance, general ledger, prior-year accounts and opening balances'),
                $this->doc('tax_payroll_records', 'VAT returns, tax filings, payroll summaries, loan/asset schedules and inventory records, where relevant'),
            ]),

            'Payroll & Statutory Deduction' => $this->form([
                $this->t('business_name', 'Employer legal name', self::R + ['prefill' => 'proposed_name', 'section' => 'Employer']),
                $this->sel('business_structure', 'Business structure', ['Business name', 'Limited company', 'Partnership', 'NGO / Incorporated trustees'], ['other' => true]),
                $this->t('cac_rc_number', 'CAC / registration number', ['help' => 'If applicable']),
                $this->ta('business_address', 'Address'),
                $this->t('full_name', 'Contact person', self::R + ['prefill' => 'user.name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->ta('registrations', 'Tax and employer registrations', ['help' => 'TIN; relevant state/internal revenue service; pension/PENCOM status; ITF/NSITF status where applicable; other registrations held', 'section' => 'Registrations']),
                $this->grp('worker_counts', 'Workers', [
                    $this->gf('category', 'Category', 'select', ['options' => ['Full-time', 'Part-time', 'Contract', 'Temporary', 'Directors']]),
                    $this->gf('count', 'Headcount', 'number'),
                ], ['add_label' => 'Add another category', 'section' => 'Workforce', 'help' => 'Number of workers by category']),
                $this->t('employee_locations', 'Employee locations', ['help' => 'State(s) where staff work — sets tax/payroll jurisdiction']),
                $this->sel('payroll_frequency', 'Payroll frequency', ['Monthly', 'Weekly'], ['other' => true, 'section' => 'Payroll']),
                $this->t('pay_date', 'Pay date and period', ['help' => 'Usual payroll date and payroll cut-off']),
                $this->ta('pay_components', 'Pay components', ['help' => 'Basic pay, allowances, bonuses, commissions, benefits in kind, overtime and deductions']),
                $this->sel('payroll_process', 'Current payroll process', ['Spreadsheet', 'Software', 'Outsourced', 'No process yet']),
                $this->sel('prior_payroll', 'Prior payroll prepared?', ['Yes', 'No', 'Partly']),
                $this->t('last_payroll_period', 'Last completed payroll period', $this->whenAny('prior_payroll', ['Yes', 'Partly'])),
                $this->ta('employee_records', 'Employee onboarding data', ['help' => 'What records are available for each worker? Personal details are collected through a secure, restricted workflow only after engagement.']),
                $this->ta('paye_status', 'PAYE status', ['help' => 'Registered / filed? Which state authority and periods? Outstanding returns, assessments or notices?', 'section' => 'Statutory']),
                $this->ta('pension_status', 'Pension status', ['help' => 'Pension scheme/provider and contribution records, if applicable']),
                $this->ta('other_statutory', 'Other statutory items', ['help' => 'NHF, NSITF, ITF, group life insurance or other obligations — our compliance team determines applicability.']),
                $this->ta('prior_remittances', 'Prior deductions / remittances', ['help' => 'Are deductions calculated, paid and reconciled? Any outstanding periods?']),
                $this->ms('deliverables', 'Required deliverables', ['Payroll calculation', 'Payslips', 'Payroll register', 'Statutory schedules / returns', 'Payment instructions', 'Reconciliation'], ['section' => 'Scope', 'help' => 'Select the agreed scope.']),
                $this->t('payroll_approver', 'Approval and payment authority', ['help' => 'Who approves payroll? Who may submit filings or instruct payments?']),
                $this->t('urgent_deadlines', 'Urgent deadlines', ['help' => 'Next payroll date and any statutory filing/remittance deadlines']),
                $this->chk('declaration', 'I confirm I am authorised to share employee information and authorise the agreed processing under the service agreement.', self::R),
            ], [
                $this->doc('payroll_register', 'Prior payroll register, payslips and payroll summaries for the agreed period'),
                $this->doc('employee_pay_details', 'Employee pay details, employment status, start/end dates and approved changes (collected securely)'),
                $this->doc('paye_filings', 'Prior PAYE filings, assessments, remittance evidence and state tax registration details'),
                $this->doc('pension_schedules', 'Pension contribution schedules and remittance records, where applicable'),
                $this->doc('statutory_records', 'ITF / NSITF / NHF or other statutory records, only where applicable'),
                $this->doc('pay_policies', 'Employer policies or approved pay/benefit schedules'),
            ]),

            // Service is created by ServicePhaseSeeder (Accounting & Payroll group).
            'Tax Audit' => $this->form([
                $this->t('business_name', 'Organisation legal name', self::R + ['prefill' => 'proposed_name', 'section' => 'Organisation']),
                $this->t('full_name', 'Contact person', self::R + ['prefill' => 'user.name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->sel('business_structure', 'Business structure', ['Business name', 'Limited company', 'Partnership', 'NGO / Incorporated trustees'], ['other' => true]),
                $this->t('cac_rc_number', 'CAC / registration number'),
                $this->t('tin', 'TIN', ['section' => 'Tax']),
                $this->t('tax_authority', 'Relevant federal / state tax authority'),
                $this->sel('assistance_type', 'Type of assistance required', ['Pre-audit review', 'Tax authority audit or enquiry', 'Assessment objection support', 'Filing review', 'Tax health check', 'Not sure'], self::R),
                $this->ms('tax_types', 'Tax type', ['Company income tax', 'Personal income tax / PAYE', 'VAT', 'Withholding tax'], ['other' => true]),
                $this->ta('periods_under_review', 'Periods under review', ['help' => 'Specific months/years — identify all years involved']),
                $this->sel('notice_received', 'Notice received?', ['Yes', 'No']),
                $this->ta('notice_details', 'Notice type, date received, authority and response deadline', $this->when('notice_received', 'Yes')),
                $this->sel('current_status', 'Current status', ['Information requested', 'Field visit scheduled', 'Assessment issued', 'Objection / appeal underway', 'Voluntary review'], ['other' => true]),
                $this->ta('previous_returns', 'Previous returns filed', ['help' => 'Which returns and periods; any missing or late returns']),
                $this->sel('prior_audits', 'Prior audits / reviews', ['Yes', 'No']),
                $this->ta('prior_audit_outcome', 'Outcome and unresolved items, if known', $this->when('prior_audits', 'Yes')),
                $this->sel('books_status', 'Books and records status', ['Complete', 'Partial', 'Missing', 'Not sure']),
                $this->t('year_end', 'Accounting year-end', ['help' => 'Day and month — and whether a full 12-month set of accounts exists for each relevant period']),
                $this->ta('known_risks', 'Known risks / issues', ['help' => 'Unreconciled accounts, unrecorded income, disallowed expenses, VAT/PAYE/WHT issues, penalties, prior assessments or other concerns']),
                $this->t('prior_adviser', 'Current / previous accountant or tax adviser', ['help' => 'Include whether we have permission to contact them for a handover']),
                $this->sel('outcome_sought', 'Outcome sought', ['Understand notice', 'Prepare records', 'Review exposure', 'Respond to request'], ['other' => true]),
                $this->t('deadline_contact', 'Deadline and named contact / team on the notice'),
                $this->chk('declaration', 'I confirm the documents are authentic and authorise review for the agreed purpose.', self::R),
            ], [
                $this->doc('tax_notice', 'Full tax authority notice, audit letter, information request or assessment, including deadlines'),
                $this->doc('tax_returns', 'Relevant tax returns and proof of filing/payment for the periods'),
                $this->doc('financial_statements', 'Annual financial statements, trial balance, general ledger and reconciliations'),
                $this->doc('transaction_records', 'Sales/purchase records, invoices, bank statements and payroll/VAT/WHT records relevant to the scope'),
                $this->doc('prior_adviser_reports', 'Prior accountant/adviser reports, objections, decisions or settlement documents'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | COMPLIANCE & REGULATORY / POST-INCORPORATION
     |------------------------------------------------------------------ */

    private function addressBlock(string $p, array $x = [], ?string $section = null): array
    {
        $fields = [
            $this->t("{$p}house_number", 'House number / building name', $x),
            $this->t("{$p}street", 'Street name', $x),
            $this->t("{$p}city", 'City / town / village', $x),
            $this->t("{$p}lga", 'LGA', $x),
            $this->t("{$p}state", 'State', $x),
            $this->t("{$p}postcode", 'Postcode', $x),
        ];

        if ($section) {
            $fields[0]['section'] = $section;
        }

        return $fields;
    }

    private function complianceForms(): array
    {
        return [
            'Annual Returns' => $this->form([
                $this->t('business_name', 'Name of company', self::R + ['prefill' => 'proposed_name']),
                $this->t('cac_rc_number', 'RC number', self::R),
                $this->ta('registered_address', 'Registered office address', self::R),
                $this->t('share_capital', 'Total share capital (₦)', self::R),
                $this->t('annual_turnover', 'Total annual turnover (₦)', self::R),
                $this->sel('company_type', 'Company type', ['Private limited company (LTD)', 'Public limited company (PLC)', 'Company limited by guarantee', 'Unlimited company'], self::R + ['other' => true]),
                $this->ms('share_classes', 'Class of shares', ['Ordinary', 'Preference', 'Deferred / Founders shares'], self::R),
                $this->t('net_assets', 'Total value of net assets (₦)', self::R),
                $this->grp('directors', 'Director', [
                    $this->gf('name', 'Director name', 'text', self::R),
                    $this->gf('email', 'Director email', 'email', self::R),
                ], ['required' => true, 'min_entries' => 2, 'add_label' => 'Add another director', 'help' => 'Name and email address of two directors.']),
            ]),

            'ITF' => $this->form([
                $this->sel('assistance_needed', 'What assistance do you need?', ['New registration', 'Renewal', 'Contribution or payment guidance', 'Certificate or record issue', 'Other'], self::R),
                $this->t('itf_number', 'ITF registration number, if already registered'),
                $this->num('employee_count', 'Approximate number of employees', ['help' => 'An estimate is acceptable.']),
                $this->ta('business_description', 'Briefly describe your business activities'),
                $this->ta('outstanding_issues', 'Any outstanding notice, payment issue or deadline?'),
            ], [
                $this->doc('previous_itf_certificate', 'Previous ITF certificate (for renewal, where applicable)'),
                $this->doc('cac_certificate', 'CAC registration document'),
                $this->doc('itf_notice', 'Relevant ITF notice or correspondence'),
                $this->doc('tax_clearance', 'Tax Clearance Certificate'),
                $this->doc('audited_accounts', 'Audited accounts'),
            ]),

            'NSITF' => $this->form([
                $this->sel('assistance_needed', 'What assistance do you need?', ['New registration', 'Renewal or continuation', 'Certificate or record issue', 'Contribution or payment issue', 'Not sure'], self::R + ['other' => true]),
                $this->t('nsitf_number', 'NSITF employer or registration number, if available'),
                $this->num('employee_count', 'Approximate number of employees'),
                $this->ta('outstanding_issues', 'Any outstanding notice, contribution issue or deadline?'),
            ], [
                $this->doc('cac_certificate', 'CAC documentation and previous certificate'),
                $this->doc('previous_nsitf_certificate', 'Previous NSITF certificate, if already registered or renewing'),
                $this->doc('nsitf_notice', 'Relevant NSITF notice or correspondence'),
            ]),

            'SCUML Registration' => $this->form([
                $this->t('business_name', 'Name of company', self::R + ['prefill' => 'proposed_name', 'section' => 'Company details']),
                $this->ta('registered_address', 'Registered office address', self::R),
                $this->t('cac_rc_number', 'RC number', self::R),
                $this->grp('directors', 'Director', [
                    $this->gf('name', 'Director name', 'text', self::R),
                    $this->gf('tin', 'TIN number'),
                    $this->gf('dob', 'Date of birth', 'date'),
                    $this->gf('nin', 'NIN'),
                    $this->gf('bvn', 'BVN'),
                    $this->gf('bank_account', 'Bank account details'),
                    $this->gf('email', 'Email address', 'email'),
                    $this->gf('phone', 'Phone number', 'tel'),
                ], ['section' => 'Director details', 'min_entries' => 1, 'add_label' => 'Add another director', 'help' => 'BVN is needed for at least one director.']),
                $this->ta('nature_of_business', 'Nature of business', self::R),
            ], [
                $this->doc('cac_documents', 'All CAC documents (certificate, status report and MEMART)'),
                $this->doc('tin_slip', 'TIN slip (if the CAC certificate does not show the TIN)'),
                $this->doc('nin_slip', 'Means of identification (NIN slip)'),
            ]),

            'NDPA Compliance Filing' => $this->form([
                $this->sel('organisation_type', 'Type of organisation', ['Private company', 'Public organisation', 'NGO or charity', 'Sole proprietor'], self::R + ['other' => true]),
                $this->ta('business_description', 'Briefly describe your business and services', self::R),
                $this->ms('data_types', 'What types of personal data does your organisation handle?', ['Customer', 'Employee', 'Supplier', 'Financial', 'Health or other sensitive', 'Children’s data', 'Not sure'], self::R + ['other' => true, 'help' => 'Do not enter actual people’s personal data in this form.']),
                $this->sel('data_subject_count', 'Approximate number of people whose data you handle', ['Under 100', '100–999', '1,000–9,999', '10,000+', 'Not sure']),
                $this->ta('data_collection_storage', 'How is personal data collected and stored?', self::R),
                $this->sel('policies_in_place', 'Do you have a privacy policy and internal data protection procedures?', ['Both', 'Privacy policy only', 'Procedures only', 'Neither', 'Not sure'], self::R),
                $this->sel('has_dpo', 'Do you have a designated Data Protection Officer or contact?', ['Yes', 'No', 'Not sure'], self::R),
                $this->ms('support_needed', 'What support do you need?', ['Compliance assessment', 'Filing or registration support', 'Documentation review', 'Privacy policy or procedures', 'Response to notice', 'Not sure'], self::R + ['other' => true]),
                $this->sel('previous_filing', 'Have you made a previous filing or received a notice?', ['Previous filing', 'Notice received', 'Neither', 'Not sure'], self::R),
            ], [
                $this->doc('privacy_policy', 'Privacy policy, if available'),
                $this->doc('data_protection_docs', 'Existing data protection or privacy documentation, if available'),
                $this->doc('previous_filing_ack', 'Previous filing acknowledgement or certificate, if applicable'),
                $this->doc('ndpc_notice', 'Relevant notice or correspondence, if applicable'),
            ]),

            'PENCOM License' => $this->form([
                $this->t('license_sought', 'What PENCOM licence or service are you seeking?', self::R + ['help' => 'If unsure of the category, describe the proposed pension-related activity.']),
                $this->sel('application_type', 'Is this a new application, renewal or another matter?', ['New application', 'Renewal', 'Amendment or update', 'Not sure'], self::R + ['other' => true]),
                $this->t('existing_license', 'Existing licence number and expiry date, if applicable'),
                $this->ta('organisation_activity', 'Describe the organisation and intended regulated activity', self::R),
                $this->sel('pencom_contacted', 'Has PENCOM previously contacted the organisation or raised a query?', ['Yes', 'No', 'Not sure'], self::R),
                $this->ta('pencom_query_details', 'Details and any deadline', $this->when('pencom_contacted', 'Yes')),
            ], [
                $this->doc('pension_remita', 'Pension Remita evidence or receipt, as applicable'),
                $this->doc('group_life_insurance', 'Group Life Insurance certificate'),
                $this->doc('tax_clearance', 'Tax Clearance Certificate'),
                $this->doc('audited_accounts', 'Audited accounts'),
                $this->doc('existing_pencom_license', 'Existing PENCOM licence or previous certificate, for renewal or update'),
                $this->doc('pencom_correspondence', 'Relevant PENCOM correspondence or checklist, if available'),
            ]),

            'NUPRC Permit' => $this->form([
                $this->sel('application_type', 'Is this a new permit or renewal?', ['New application', 'Renewal', 'Amendment or update', 'Not sure'], self::R + ['other' => true]),
                $this->sel('permit_category', 'Which permit category do you believe applies?', ['General', 'Major', 'Specialized', 'Not sure'], self::R + ['help' => 'Our compliance team confirms the correct category against current requirements.']),
                $this->ta('services_description', 'Describe the services your business provides or intends to provide to the oil and gas industry', self::R),
                $this->sel('holds_permit', 'Do you currently hold an NUPRC permit?', ['Yes', 'No', 'Application in progress', 'Not sure'], self::R),
                $this->t('existing_permit', 'Existing permit number and expiry date', $this->when('holds_permit', 'Yes')),
                $this->ta('deadline_or_query', 'Any deadline or outstanding NUPRC query?'),
            ], [
                $this->doc('cac_certificate', 'CAC registration documents'),
                $this->doc('existing_nuprc_permit', 'Existing NUPRC permit, for renewal or update'),
                $this->doc('tax_documents', 'Tax clearance or tax-related documents, if available'),
                $this->doc('company_profile', 'Company profile and description of services'),
                $this->doc('equipment_list', 'Equipment or technical capability list, if relevant'),
                $this->doc('nuprc_correspondence', 'Relevant NUPRC correspondence or checklist, if available'),
            ]),

            'Change of Company Director' => $this->form([
                $this->t('business_name', 'Company name', self::R + ['prefill' => 'proposed_name', 'section' => 'Company']),
                $this->t('cac_rc_number', 'RC number', self::R),
                $this->sel('director_action', 'What do you need?', ['Add a director', 'Replace a director'], self::R),
                $this->t('outgoing_director', 'Name of director to be removed / replaced', self::R + $this->when('director_action', 'Replace a director')),
                $this->t('surname', 'Surname', self::R + ['section' => 'New director']),
                $this->t('first_name', 'First name', self::R),
                $this->t('other_names', 'Other names'),
                $this->dt('dob', 'Date of birth', self::R),
                $this->sel('gender', 'Gender', ['Male', 'Female']),
                $this->t('nationality', 'Nationality', self::R),
                $this->t('former_name', 'Former name, if any'),
                $this->t('former_nationality', 'Former nationality, if any'),
                $this->ph('director_phone', 'Phone number', self::R),
                $this->em('director_email', 'Email', self::R),
                $this->t('occupation', 'Business occupation, if any'),
                $this->t('service_country', 'Service address — country', ['section' => 'Service address']),
                ...$this->addressBlock('service_'),
                $this->sel('means_of_id', 'Means of ID', ['International passport', 'National ID', 'Driver’s licence'], self::R),
            ]),

            'Change of Company Address' => $this->form([
                $this->t('business_name', 'Company name', self::R + ['prefill' => 'proposed_name', 'section' => 'Company']),
                $this->t('cac_rc_number', 'RC number', self::R),
                ...$this->addressBlock('new_office_', self::R, 'New office address'),
                $this->sel('head_office_different', 'Is the head office different from the new registered office?', ['No — same address', 'Yes — different address'], ['section' => 'Head office']),
                ...$this->addressBlock('head_office_', $this->when('head_office_different', 'Yes — different address')),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | CLIENT BRIEF  (DASformation-Client-Intake-Form.docx)
     | Branding & Design + Digital Marketing — 17 services.
     |------------------------------------------------------------------ */

    /** Section heading for each shared brief question key. */
    private const BRIEF_SECTIONS = [
        'full_name' => 'About you and your business', 'role' => 'About you and your business', 'email' => 'About you and your business',
        'phone' => 'About you and your business', 'business_name' => 'About you and your business', 'cac_rc_number' => 'About you and your business',
        'industry' => 'About you and your business', 'location' => 'About you and your business', 'business_stage' => 'About you and your business',
        'website_url' => 'About you and your business', 'existing_handles' => 'About you and your business', 'business_description' => 'About you and your business',
        'logo_status' => 'Your brand', 'logo_name' => 'Your brand', 'tagline' => 'Your brand', 'brand_words' => 'Your brand', 'logo_style' => 'Your brand',
        'lettering_style' => 'Your brand', 'brand_colours' => 'Your brand', 'colours_avoid' => 'Your brand', 'admired_brands' => 'Your brand',
        'dont_want' => 'Your brand', 'brand_use' => 'Your brand', 'existing_material' => 'Your brand',
        'ideal_customer' => 'Customers and competitors', 'sell_to' => 'Customers and competitors', 'age_groups' => 'Customers and competitors',
        'customer_locations' => 'Customers and competitors', 'competitors' => 'Customers and competitors', 'differentiator' => 'Customers and competitors',
        'platforms_active' => 'Digital marketing', 'follower_counts' => 'Digital marketing', 'post_frequency' => 'Digital marketing',
        'customer_list_size' => 'Digital marketing', 'website_platform' => 'Digital marketing', 'photo_video' => 'Digital marketing',
        'content_languages' => 'Digital marketing', 'tone_of_voice' => 'Digital marketing', 'key_dates' => 'Digital marketing',
        'success_looks_like' => 'Digital marketing', 'admin_access' => 'Digital marketing',
        'start_date' => 'Timeline, budget and contact', 'hard_deadline' => 'Timeline, budget and contact', 'project_budget' => 'Timeline, budget and contact',
        'approver' => 'Timeline, budget and contact', 'contact_method' => 'Timeline, budget and contact', 'contact_time' => 'Timeline, budget and contact',
        'heard_about' => 'Timeline, budget and contact', 'other_notes' => 'Timeline, budget and contact',
        'data_consent' => 'Consent',
    ];

    private const BRIEF_ABOUT = ['full_name', 'role', 'email', 'phone', 'business_name', 'cac_rc_number', 'industry', 'location', 'business_stage', 'website_url', 'existing_handles', 'business_description'];

    private const BRIEF_TIMELINE = ['start_date', 'hard_deadline', 'project_budget', 'approver', 'contact_method', 'contact_time', 'heard_about', 'other_notes'];

    /** One shared question from the client brief, worded as in the document. */
    private function bq(string $key): array
    {
        return match ($key) {
            'full_name' => $this->t('full_name', 'Your full name', self::R + ['prefill' => 'user.name']),
            'role' => $this->t('role', 'Your role', ['placeholder' => 'e.g. Founder, Marketing Lead']),
            'email' => $this->em('email', 'Email address (official)', self::R + ['prefill' => 'user.email']),
            'phone' => $this->ph('phone', 'Phone / WhatsApp', self::R + ['prefill' => 'user.phone', 'placeholder' => 'e.g. 0801 234 5678']),
            'business_name' => $this->t('business_name', 'Business name', self::R + ['prefill' => 'proposed_name', 'help' => 'Exactly as registered, or as it should appear on designs']),
            'cac_rc_number' => $this->t('cac_rc_number', 'CAC number (RC or BN)', ['help' => 'Optional. Leave blank if you’re still registering with us']),
            'industry' => $this->sel('industry', 'Industry', ['Retail & e-commerce', 'Food & hospitality', 'Real estate & property', 'Health & wellness', 'Beauty & fashion', 'Education & training', 'Finance & fintech', 'Professional services', 'Technology', 'Logistics & transport', 'Agriculture', 'Manufacturing', 'Oil, gas & energy', 'NGO / non-profit', 'Other']),
            'location' => $this->t('location', 'Where is the business based?', ['placeholder' => 'e.g. Wuse 2, Abuja']),
            'business_stage' => $this->sel('business_stage', 'Business stage', ['Idea / pre-registration', 'Newly registered (under 1 year)', 'Operating 1–3 years', 'Established (3+ years)']),
            'website_url' => $this->t('website_url', 'Current website'),
            'existing_handles' => $this->t('existing_handles', 'Social media handles', ['placeholder' => 'e.g. @yourbrand on Instagram, LinkedIn…']),
            'business_description' => $this->ta('business_description', 'What does your business do, in one or two sentences?', self::R),

            'logo_status' => $this->sel('logo_status', 'Where are you with your logo?', ['Starting from scratch', 'Have one, want a refresh', 'Have one, keep it and build around it']),
            'logo_name' => $this->t('logo_name', 'Name to appear on the logo', ['help' => 'If different from the business name, e.g. a short form']),
            'tagline' => $this->t('tagline', 'Tagline or slogan', ['help' => 'Optional']),
            'brand_words' => $this->ms('brand_words', 'Pick up to 3 words that describe your brand', ['Trustworthy', 'Premium', 'Friendly', 'Bold', 'Modern', 'Traditional', 'Playful', 'Professional', 'Calm', 'Energetic', 'Eco-conscious', 'Youthful', 'Luxurious', 'Simple'], ['help' => 'Tick up to 3']),
            'logo_style' => $this->sel('logo_style', 'Logo style you lean towards', ['Name only (wordmark)', 'Symbol + name', 'Initials (lettermark)', 'Badge / emblem', 'No preference']),
            'lettering_style' => $this->sel('lettering_style', 'Lettering style', ['Clean and modern', 'Classic with serifs', 'Handwritten / script', 'Strong and blocky', 'No preference']),
            'brand_colours' => $this->t('brand_colours', 'Colours you like', ['placeholder' => 'e.g. navy and gold, earthy greens']),
            'colours_avoid' => $this->t('colours_avoid', 'Colours to avoid', ['placeholder' => 'e.g. no red, competitor uses orange']),
            'admired_brands' => $this->ta('admired_brands', 'Brands or designs you admire, and why', ['help' => 'Links help. Any industry is fine']),
            'dont_want' => $this->ta('dont_want', 'Anything you definitely don’t want'),
            'brand_use' => $this->ms('brand_use', 'Where will the brand be used?', ['Website', 'Social media', 'Shop signage', 'Packaging & labels', 'Uniforms', 'Vehicle branding', 'Business cards & stationery', 'Documents & proposals', 'Billboards / banners'], ['help' => 'Tick all that apply']),
            'existing_material' => $this->ms('existing_material', 'Do you have existing material we can use?', ['Old logo files', 'Photos of products/premises', 'Company profile / documents', 'Brand guidelines', 'None yet'], ['help' => 'You can send files to Info@DASformation.com or WhatsApp after submitting']),

            'ideal_customer' => $this->ta('ideal_customer', 'Describe your ideal customer', self::R + ['placeholder' => 'e.g. Working mothers in Abuja and Lagos, 28–45, who want quick healthy meals']),
            'sell_to' => $this->sel('sell_to', 'You mostly sell to', ['Individuals (B2C)', 'Businesses (B2B)', 'Government / institutions', 'A mix']),
            'age_groups' => $this->ms('age_groups', 'Main age groups', ['18–24', '25–34', '35–44', '45–54', '55+']),
            'customer_locations' => $this->ms('customer_locations', 'Where are your customers?', ['Our city / state', 'Across Nigeria', 'West Africa', 'Nigerians in the diaspora', 'International']),
            'competitors' => $this->ta('competitors', 'Main competitors', ['help' => 'Names or links']),
            'differentiator' => $this->ta('differentiator', 'What makes you different from them?'),

            'platforms_active' => $this->ms('platforms_active', 'Platforms you’re active on now', ['Instagram', 'Facebook', 'TikTok', 'LinkedIn', 'X (Twitter)', 'YouTube', 'WhatsApp Business', 'Google Business Profile', 'None yet']),
            'follower_counts' => $this->t('follower_counts', 'Rough follower counts', ['placeholder' => 'e.g. IG 1.2k, FB 800']),
            'post_frequency' => $this->sel('post_frequency', 'How often do you post now?', ['Not posting', 'A few times a month', 'Weekly', 'Several times a week', 'Daily']),
            'customer_list_size' => $this->sel('customer_list_size', 'Size of your email or customer list', ['No list yet', 'Under 500', '500 – 2,000', '2,000 – 10,000', 'Over 10,000']),
            'website_platform' => $this->sel('website_platform', 'Your website runs on', ['No website', 'WordPress', 'Wix / Squarespace', 'Shopify', 'Custom-built', 'Not sure']),
            'photo_video' => $this->sel('photo_video', 'Photos and video for posts', ['We have good photos/videos', 'We can shoot on phone', 'We need a professional shoot', 'Use stock and designed graphics']),
            'content_languages' => $this->ms('content_languages', 'Languages for content', ['English', 'Pidgin', 'Yoruba', 'Hausa', 'Igbo', 'French']),
            'tone_of_voice' => $this->sel('tone_of_voice', 'Tone of voice', ['Formal and corporate', 'Warm and friendly', 'Fun and witty', 'Educational', 'Bold and direct']),
            'key_dates' => $this->ta('key_dates', 'Key dates or campaigns coming up', ['placeholder' => 'e.g. Store opening 15 Nov, Black Friday, December festive sales']),
            'success_looks_like' => $this->ta('success_looks_like', 'How will you judge success after 3 months?', ['placeholder' => 'e.g. 50 WhatsApp enquiries a month, 2k Instagram followers']),
            'admin_access' => $this->sel('admin_access', 'Can you share admin access to your pages and ad accounts?', ['Yes', 'Yes, after we sign an agreement', 'Need help setting up accounts']),

            'start_date' => $this->dt('start_date', 'Preferred start date'),
            'hard_deadline' => $this->t('hard_deadline', 'Hard deadline, if any', ['placeholder' => 'e.g. Logo before launch on 1 Dec']),
            'project_budget' => $this->sel('project_budget', 'Overall budget for this project', ['Under ₦50,000', '₦50,000 – ₦100,000', '₦100,000 – ₦250,000', '₦250,000 – ₦500,000', 'Over ₦500,000', 'Need advice']),
            'approver' => $this->t('approver', 'Who approves designs and content?', ['placeholder' => 'e.g. Name and role']),
            'contact_method' => $this->sel('contact_method', 'Best way to reach you', ['WhatsApp', 'Phone call', 'Email']),
            'contact_time' => $this->sel('contact_time', 'Best time', ['Morning (9am – 12pm)', 'Afternoon (12pm – 3pm)', 'Late afternoon (3pm – 5pm)', 'Any time']),
            'heard_about' => $this->sel('heard_about', 'How did you hear about us?', ['Instagram', 'Facebook', 'LinkedIn', 'Google search', 'Referral', 'Already a DASformation client', 'Event', 'Other']),
            'other_notes' => $this->ta('other_notes', 'Anything else we should know?'),

            'data_consent' => $this->chk('data_consent', 'I agree that DASformation may store these details and contact me about this brief, in line with the Nigeria Data Protection Act 2023.', self::R),
        };
    }

    /** Shared brief questions, with each section heading on its first question. */
    private function brief(array $keys): array
    {
        $out = [];
        $last = null;

        foreach ($keys as $key) {
            $q = $this->bq($key);
            $section = self::BRIEF_SECTIONS[$key];

            if ($section !== $last) {
                $q['section'] = $section;
                $last = $section;
            }

            $out[] = $q;
        }

        return $out;
    }

    /** Optional upload slots matching the brief’s “existing material” choices. */
    private function briefDocs(array $which): array
    {
        $all = [
            'old_logo' => 'Old logo files',
            'photos' => 'Photos of products/premises',
            'company_profile' => 'Company profile / documents',
            'brand_guidelines' => 'Brand guidelines',
        ];

        return array_map(fn (string $k) => $this->doc($k, $all[$k]), $which);
    }

    /** About + chosen brand/customer questions + the service's own + timeline + consent. */
    private function briefForm(array $brandAndCustomers, array $own, array $docs, array $timeline = self::BRIEF_TIMELINE): array
    {
        return $this->form([
            ...$this->brief([...self::BRIEF_ABOUT, ...$brandAndCustomers]),
            ...$own,
            ...$this->brief([...$timeline, 'data_consent']),
        ], $this->briefDocs($docs));
    }

    /** The nine Branding & Design services that previously shared one generic form. */
    private function clientBriefForms(): array
    {
        $core = ['brand_words', 'brand_colours', 'colours_avoid', 'admired_brands', 'dont_want', 'existing_material'];
        $full = ['logo_status', 'logo_name', 'tagline', 'brand_words', 'logo_style', 'lettering_style', 'brand_colours', 'colours_avoid', 'admired_brands', 'dont_want', 'brand_use', 'existing_material'];

        return [
            'Logo Design' => $this->briefForm(
                [...$full, 'ideal_customer', 'sell_to'],
                [
                    $this->ms('logo_variants', 'Which logo versions do you need?', ['Full-colour logo', 'One-colour version', 'White / reversed version for dark backgrounds', 'Small icon for social profiles and favicons'], ['section' => 'Logo files', 'other' => true, 'help' => 'The package includes files for digital and print, with one revision round.']),
                ],
                ['old_logo', 'brand_guidelines'],
            ),

            'Flyer Design' => $this->briefForm(
                [...$core, 'ideal_customer', 'sell_to', 'customer_locations'],
                [
                    $this->sel('flyer_purpose', 'What is the flyer for?', ['Promote a product or service', 'Announce an event or launch', 'Company overview', 'Recruitment', 'Discount or special offer'], ['other' => true, 'section' => 'Your flyer']),
                    $this->ta('flyer_message', 'Headline, key message, offers or prices, and the action you want readers to take', self::R),
                    $this->ta('flyer_contact', 'Contact details, address, website or QR code to show on the flyer'),
                    $this->sel('flyer_format', 'Where will it be used?', ['Print', 'WhatsApp / social media (digital)', 'Both print and digital']),
                    $this->sel('flyer_size', 'Preferred size', ['A5', 'A4', 'A3', 'Social media size', 'Not sure — advise me']),
                ],
                ['old_logo', 'photos', 'brand_guidelines'],
            ),

            'Brochure Design' => $this->briefForm(
                [...$core, 'ideal_customer', 'sell_to', 'age_groups', 'customer_locations', 'competitors', 'differentiator'],
                [
                    $this->sel('brochure_purpose', 'What is the brochure for?', ['Introduce the company', 'Present services or products', 'Investor or partner pitch', 'Event or exhibition', 'Sales handout'], ['other' => true, 'section' => 'Your brochure']),
                    $this->sel('brochure_format', 'Format', ['Two-panel / single fold', 'Tri-fold', 'Multi-page booklet (4–8 pages)', 'Multi-page booklet (8+ pages)', 'Not sure — advise me']),
                    $this->ms('brochure_sections', 'Sections to include', ['About us', 'Services / products', 'Pricing or packages', 'Team', 'Portfolio / case studies', 'Testimonials', 'Contact and locations'], ['other' => true]),
                    $this->sel('brochure_content_ready', 'Is your text ready?', ['Yes — written and ready', 'Partly written', 'Not yet — I will send rough notes']),
                    $this->ms('brochure_distribution', 'How will it be shared?', ['Printed handout', 'Email / PDF', 'Website download', 'Events and exhibitions']),
                ],
                ['old_logo', 'photos', 'company_profile', 'brand_guidelines'],
            ),

            'Mock-ups' => $this->briefForm(
                ['brand_colours', 'brand_use', 'existing_material'],
                [
                    $this->ms('mockup_items', 'Which items do you want mocked up?', ['T-shirt', 'Caps', 'Bags', 'Letterhead', 'Company tag', 'Uniforms', 'Packaging'], self::R + ['other' => true, 'section' => 'Your mock-ups']),
                    $this->num('mockup_count', 'How many different items or views do you need?'),
                    $this->sel('mockup_artwork', 'Is your logo / artwork ready?', ['Yes — logo and artwork are ready', 'I need a logo first', 'Not sure']),
                    $this->ms('mockup_purpose', 'What will you use them for?', ['Showing a client or investor', 'Briefing a printer or supplier', 'Social media', 'Deciding before we produce']),
                ],
                ['old_logo', 'brand_guidelines'],
            ),

            'Brand Identity Guide' => $this->briefForm(
                [...$full, 'ideal_customer', 'sell_to', 'competitors', 'differentiator'],
                [
                    $this->ms('guide_contents', 'What should the guide cover?', ['Logo usage and clear space', 'Colour palette', 'Typography', 'Imagery and photography style', 'Tone of voice', 'Stationery examples', 'Social media usage'], ['other' => true, 'section' => 'Your brand guide']),
                    $this->ms('guide_users', 'Who will use the guide?', ['Our own team', 'Designers and printers', 'Agencies or freelancers', 'Franchise or branch partners']),
                    $this->ta('brand_inconsistencies', 'Where is your brand inconsistent or unclear today?'),
                ],
                ['old_logo', 'brand_guidelines', 'company_profile'],
            ),

            'Business Card Design' => $this->briefForm(
                $core,
                [
                    $this->t('card_holder_name', 'Name to print on the card', self::R + ['section' => 'Your business card']),
                    $this->t('card_job_title', 'Job title'),
                    $this->ta('card_contact_details', 'Phone, email, address, website and social handles to show', self::R),
                    $this->sel('card_qr', 'Add a QR code?', ['Yes — link to my website', 'Yes — save my contact', 'No', 'Not sure']),
                    $this->sel('card_logo_ready', 'Is your logo ready to use?', ['Yes', 'No — I need a logo too', 'Not sure']),
                ],
                ['old_logo', 'brand_guidelines'],
            ),

            'Business Card Layout' => $this->briefForm(
                ['brand_colours', 'existing_material'],
                [
                    $this->num('staff_card_count', 'How many staff need business cards?', self::R + ['section' => 'Your staff cards', 'help' => 'Send names and titles later if you don’t have them now']),
                    $this->sel('staff_details_ready', 'Do you have staff names and titles ready?', ['Yes — I will upload them now', 'No — I will send them later']),
                    $this->ms('card_fields', 'What should appear on each card?', ['Name', 'Job title', 'Phone', 'Email', 'Office address', 'Website', 'Social handle', 'QR code']),
                    $this->sel('card_design_status', 'Do you already have a card design?', ['Yes — use my current design', 'No — I need the design first (Business Card Design)', 'Not sure']),
                    $this->ms('card_deliverable', 'Files you need', ['Print-ready file', 'Editable file']),
                ],
                ['old_logo', 'brand_guidelines'],
            ),

            'Letterhead Templates' => $this->briefForm(
                ['brand_colours', 'existing_material'],
                [
                    $this->ta('letterhead_header_info', 'Details for the header: address, phone, email and website', self::R + ['section' => 'Your letterhead']),
                    $this->ta('letterhead_footer_info', 'Details for the footer, e.g. RC number, TIN, branch addresses'),
                    $this->ms('letterhead_formats', 'Which formats do you need?', ['Print-ready PDF', 'Editable Word file', 'Editable Google Docs file'], self::R),
                ],
                ['old_logo', 'brand_guidelines'],
            ),

            'Full Brand Kit' => $this->briefForm(
                [...$full, 'ideal_customer', 'sell_to', 'age_groups', 'customer_locations', 'competitors', 'differentiator'],
                [
                    $this->ms('kit_components', 'Which parts of the kit do you need?', ['Logo', 'Brand identity guide', 'Business cards', 'Letterhead', 'Social media kit', 'Flyer', 'Brochure', 'Mock-ups', 'Not sure — advise me'], self::R + ['section' => 'Your full brand kit']),
                    $this->ta('kit_priority', 'Which items are most urgent, and why?'),
                ],
                ['old_logo', 'photos', 'company_profile', 'brand_guidelines'],
            ),
        ];
    }

    /**
     * Brief questions that the earlier-written services were still missing.
     * Only keys the form does not already have are appended, so nothing is
     * asked twice.
     *
     * @return array<string, list<string>> service name => brief keys
     */
    private function briefAdditions(): array
    {
        $tail = [...self::BRIEF_TIMELINE, 'data_consent'];

        return [
            'Social Media Management (Monthly)' => ['platforms_active', 'follower_counts', 'post_frequency', 'photo_video', 'content_languages', 'tone_of_voice', 'key_dates', 'admin_access', ...$tail],
            'SEO Optimization (Monthly)' => ['website_platform', 'content_languages', 'competitors', 'differentiator', 'success_looks_like', ...$tail],
            'Paid Advertising' => ['platforms_active', 'photo_video', 'key_dates', 'competitors', 'success_looks_like', 'admin_access', ...$tail],
            'Email Marketing' => ['tone_of_voice', 'content_languages', 'key_dates', 'success_looks_like', ...$tail],
            'Content Marketing' => ['photo_video', 'content_languages', 'tone_of_voice', 'key_dates', 'competitors', 'differentiator', 'success_looks_like', ...$tail],
            'Full Digital Marketing Package' => ['platforms_active', 'follower_counts', 'post_frequency', 'customer_list_size', 'website_platform', 'photo_video', 'content_languages', 'tone_of_voice', 'key_dates', 'admin_access', 'sell_to', 'age_groups', 'customer_locations', 'competitors', 'differentiator', ...$tail],
            'Social Media Kit' => ['brand_words', 'colours_avoid', 'dont_want', ...$tail],
            // already asks for deadline, budget and sign-off in its own words
            'Business Development Publication' => ['start_date', 'contact_method', 'contact_time', 'heard_about', 'other_notes', 'data_consent'],
        ];
    }

    private function applyBriefAdditions(array $forms): array
    {
        foreach ($this->briefAdditions() as $name => $keys) {
            $have = array_column($forms[$name]['questions'], 'key');
            $keys = array_values(array_diff($keys, $have));

            $forms[$name]['questions'] = array_values(array_merge($forms[$name]['questions'], $this->brief($keys)));
        }

        return $forms;
    }

    /* ------------------------------------------------------------------
     | INCORPORATION OF A LIMITED LIABILITY COMPANY (Post_Incorporation_Form.docx)
     |------------------------------------------------------------------ */

    /** One director / secretary block: name, email, phone, DOB, address. */
    private function personBlock(string $p, string $section, bool $required): array
    {
        $x = $required ? self::R : [];

        return [
            $this->t("{$p}name", 'Name', $x + ['section' => $section]),
            $this->em("{$p}email", 'Email address', $x),
            $this->ph("{$p}phone", 'Phone number', $x),
            $this->dt("{$p}dob", 'Date of birth', $x),
            $this->ta("{$p}address", 'Address (please add the state and LGA)', $x),
        ];
    }

    private function incorporationForms(): array
    {
        return [
            'Private Ltd Incorporation Filing' => $this->form([
                $this->t('business_name', 'Proposed name of company', self::R + ['prefill' => 'proposed_name', 'section' => 'Company']),
                $this->ta('nature_of_business', 'Nature/object of company', self::R),
                $this->ta('registered_address', 'Address of the company', self::R),
                $this->em('company_email', 'Email of company', self::R),
                ...$this->personBlock('director1_', '1st director’s details', true),
                ...$this->personBlock('director2_', '2nd director’s details (optional)', false),
                ...$this->personBlock('secretary_', 'Secretary’s details (optional)', false),
                $this->ta('share_distribution', 'The way the shares will be distributed amongst the shareholders (if there is more than one shareholder)', ['section' => 'Shareholding']),
            ], [
                $this->doc('signature', 'Signature of each director and secretary (sign on plain white paper and send)'),
                $this->doc('nin', 'NIN of each director and secretary'),
                $this->doc('passport_photo', 'Passport photograph of each director and secretary'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | POST INCORPORATION  (Post_Incorporation_Form.docx)
     |------------------------------------------------------------------ */

    /** "Company Detail": NAME OF COMPANY / REGISTERED OFFICE ADDRESS / RC. */
    private function companyDetail(): array
    {
        return [
            $this->t('business_name', 'Name of company', self::R + ['prefill' => 'proposed_name', 'section' => 'Company details']),
            $this->ta('registered_address', 'Registered office address', self::R),
            $this->t('cac_rc_number', 'RC number', self::R),
        ];
    }

    private function resolutionDoc(string $key, string $label, bool $required = false): array
    {
        return $this->doc($key, $label, $required);
    }

    /**
     * One person-with-significant-control block, shared by "Notice of Change
     * in Details of PSC" and "Notice of Change of PSC" (identical fields in
     * the Word form).
     */
    private function pscPersonFields(): array
    {
        return [
            $this->sel('psc_title', 'Title', ['Mr', 'Mrs', 'Miss', 'Ms', 'Dr', 'Prof', 'Chief', 'Alhaji', 'Alhaja'], ['other' => true, 'section' => 'Personal details']),
            $this->t('psc_first_name', 'First name', self::R),
            $this->t('psc_surname', 'Surname', self::R),
            $this->t('psc_other_name', 'Other name'),
            $this->t('psc_former_name', 'Former name'),
            $this->t('psc_designation', 'Designation'),
            $this->t('psc_nationality', 'Nationality', self::R),
            $this->sel('psc_id_type', 'Identification type', ['National ID (NIN)', 'International passport', 'Driver’s licence', 'Voter’s card'], ['other' => true]),
            $this->t('psc_id_number', 'Identification number'),
            $this->sel('psc_gender', 'Gender', ['Male', 'Female']),
            $this->em('psc_email', 'Email'),
            $this->ph('psc_phone', 'Phone number'),
            $this->t('psc_tax_residency', 'Tax residency'),
            $this->t('psc_tin', 'Tax identification number'),
            $this->dt('psc_dob', 'Date of birth'),
            $this->t('psc_service_building', 'Building name / number', ['section' => 'Address — service']),
            $this->t('psc_service_street', 'Street name'),
            $this->t('psc_service_city', 'City'),
            $this->t('psc_service_country', 'Country'),
            $this->t('psc_service_state', 'State'),
            $this->t('psc_residential_building', 'Building name / number', ['section' => 'Address — residential']),
            $this->t('psc_residential_street', 'Street name'),
            $this->t('psc_residential_city', 'City'),
            $this->t('psc_residential_country', 'Country'),
            $this->t('psc_residential_state', 'State'),
            $this->sel('psc_is_pep', 'Is the individual named above a politically exposed person (PEP)?', ['Yes', 'No'], ['section' => 'Politically exposed person (PEP)']),
        ];
    }

    private function postIncorporationForms(): array
    {
        $yn = ['Yes', 'No'];

        return [
            'Alteration Of Memorandum' => $this->form([
                ...$this->companyDetail(),
                $this->ta('objects_to_add', 'Objects you want to add (if applicable)', ['section' => 'Alteration']),
                $this->ta('objects_to_remove', 'Objects to be removed (if applicable)'),
                $this->dt('resolution_date', 'Date of the special resolution for the alteration of the memorandum', self::R),
            ], [
                $this->resolutionDoc('special_resolution', 'Special resolution on company letterhead'),
            ]),

            'Change Of Name' => $this->form([
                ...$this->companyDetail(),
                $this->t('new_name_1', 'Proposed new name — first choice', self::R + ['section' => 'New name']),
                $this->t('new_name_2', 'Proposed new name — second choice'),
                $this->t('new_name_3', 'Proposed new name — third choice'),
                $this->dt('resolution_date', 'Date of the special resolution', self::R),
            ], [
                $this->resolutionDoc('special_resolution', 'Special resolution on company letterhead'),
            ]),

            'Change of Company Secretary' => $this->form([
                ...$this->companyDetail(),
                $this->t('surname', 'Surname', self::R + ['section' => 'New secretary']),
                $this->t('first_name', 'First name', self::R),
                $this->t('other_names', 'Other names'),
                $this->dt('dob', 'Date of birth', self::R),
                $this->sel('gender', 'Gender', ['Male', 'Female'], self::R),
                $this->t('nationality', 'Nationality', self::R),
                $this->t('former_name', 'Former name, if any'),
                $this->t('former_nationality', 'Former nationality, if any'),
                $this->ph('secretary_phone', 'Phone number', self::R),
                $this->em('secretary_email', 'Email', self::R),
                $this->t('occupation', 'Business occupation, if any'),
                $this->t('service_country', 'Service address — country', ['section' => 'Service address']),
                $this->t('service_state', 'State'),
                $this->t('service_lga', 'LGA'),
                $this->t('service_postcode', 'Postcode'),
                $this->t('service_city', 'City / town / village'),
                $this->t('service_house_number', 'House number / building name'),
                $this->sel('means_of_id', 'Means of ID', ['International passport', 'National ID', 'Driver’s licence'], self::R + ['section' => 'Identification']),
            ], [
                $this->doc('nin', 'NIN'),
                $this->doc('ordinary_resolution', 'Ordinary resolution passed by the company'),
                $this->doc('signature', 'Signature'),
            ]),

            'Conversion / Re-registration of Company' => $this->form([
                ...$this->companyDetail(),
                $this->dt('registration_date', 'Date of registration', self::R),
                $this->sel('new_company_type', 'Company type (new company type)', [
                    'Private limited company (LTD)', 'Public limited company (PLC)', 'Company limited by guarantee', 'Unlimited company',
                ], self::R + ['other' => true, 'section' => 'Re-registration information']),
                $this->dt('resolution_date', 'Resolution date', self::R),
                $this->t('new_company_name', 'New company proposed name', self::R),
                $this->t('issued_share_capital', 'Issued share capital (₦)', self::R),
                $this->t('authorising_director', 'Name of authorising director', self::R),
            ], [
                $this->resolutionDoc('resolution', 'Resolution'),
            ]),

            'Increase & Reduction of Share Capital' => $this->form([
                ...$this->companyDetail(),
                $this->ta('nature_of_business', 'Nature of business', self::R),
                $this->t('old_share_capital', 'Old issued share capital (₦)', self::R + ['section' => 'Share capital']),
                $this->t('new_share_capital', 'New issued share capital (₦)', self::R),
                $this->sel('share_type', 'Type of shares', ['Ordinary', 'Preferred', 'Founders'], self::R),
                $this->num('share_division', 'Number of share division'),
                $this->t('price_per_share', 'Price per share (₦)'),
                $this->dt('resolution_date', 'Date of resolution', self::R),
                $this->dt('court_order_date', 'Date of court order'),
                $this->t('authorising_director', 'Name of authorising director', self::R),
            ], [
                $this->resolutionDoc('special_resolution', 'Special resolution'),
                $this->resolutionDoc('court_order', 'Court order'),
                $this->resolutionDoc('meeting_minutes', 'Minutes of the meeting'),
            ]),

            'Transfer of Shares' => $this->form([
                ...$this->companyDetail(),
                $this->t('total_share_capital', 'Total issued share capital (₦)', self::R + ['section' => 'Transfer']),
                $this->t('transferor_name', 'Name of shareholder transferring from', self::R),
                $this->t('transferee_name', 'Name of shareholder transferring to', self::R),
                $this->sel('transferee_type', 'Who are the shares being transferred to?', [
                    'Corporate shareholder', 'Foreign shareholder', 'Existing shareholder', 'Individual shareholder', 'New government agencies shareholder',
                ], self::R + ['help' => 'The documents we need depend on this choice.']),
            ], [
                $this->doc('transfer_documents', 'Supporting documents for the type of shareholder receiving the shares'),
            ]),

            'Transmission / Transfer / Surrender / New Allotment of Shares' => $this->form([
                ...$this->companyDetail(),
                $this->t('total_share_capital', 'Total issued share capital (₦)', self::R + ['section' => 'Shares']),
                $this->t('transferor_name', 'Name of shareholder transferring from', self::R),
                $this->t('transferee_name', 'Name of shareholder transferring to', self::R),
                $this->sel('transferee_type', 'Who are the shares being transferred to?', [
                    'Existing shareholder', 'Individual shareholder',
                ], self::R + ['help' => 'The documents we need depend on this choice.']),
            ], [
                $this->doc('transfer_documents', 'Supporting documents for the type of shareholder receiving the shares'),
            ]),

            'Notice Of Change in Details Of PSC' => $this->form([
                ...$this->companyDetail(),
                $this->dt('date_of_change', 'Date of change', self::R + ['section' => 'Change']),
                ...$this->pscPersonFields(),
                $this->t('affiliation_entity_name', 'Entity name', ['section' => 'PSC affiliation']),
                $this->t('affiliation_registration_number', 'Registration number'),
                $this->t('affiliation_tin', 'Tax identification number'),
                $this->t('affiliation_jurisdiction', 'Jurisdiction'),
                $this->sel('interest_direct', 'Does the PSC directly hold at least 5% of the shares or interest in a company or limited liability partnership?', $yn, ['section' => 'Interest held']),
                $this->sel('interest_indirect', 'Does the PSC indirectly hold at least 5% of the shares or interest in a company or limited liability partnership?', $yn),
            ]),

            'Notice of Change of PSC' => $this->form([
                ...$this->companyDetail(),
                $this->dt('date_became_psc', 'Date this person became a PSC', self::R + ['section' => 'PSC notification — natural person']),
                $this->dt('date_company_notified', 'Date of notification of the company', self::R),
                ...$this->pscPersonFields(),
                $this->sel('interest_direct', 'Does the PSC directly hold at least 5% of the shares or interest in a company or limited liability partnership?', $yn, ['section' => 'Interest held']),
                $this->sel('interest_indirect', 'Does the PSC indirectly hold at least 5% of the shares or interest in a company or limited liability partnership?', $yn),
                $this->sel('voting_direct', 'Does the PSC directly hold at least 5% of the voting rights in a company or limited liability partnership?', $yn, ['section' => 'Voting rights']),
                $this->sel('voting_indirect', 'Does the PSC indirectly hold at least 5% of the voting rights in a company or limited liability partnership?', $yn),
                $this->sel('right_to_appoint', 'Does the PSC hold the right to appoint or remove a majority of the directors or partners in a company or limited liability partnership?', $yn, ['section' => 'Right to appoint or remove a majority of the directors']),
            ]),

            'Notice Of Change In Particulars Of Director' => $this->form([
                ...$this->companyDetail(),
                $this->t('director_name', 'Name of director', self::R + ['section' => 'Director detail']),
                $this->ph('director_phone', 'Phone number'),
                $this->em('director_email', 'Email'),
                $this->ta('director_address', 'Address'),
                $this->t('nationality', 'Nationality'),
                $this->sel('gender', 'Gender', ['Male', 'Female']),
                $this->sel('change_reason', 'Reason for change', [
                    'Change of business occupation', 'Correction of gender', 'Correction of nationality', 'Change of name details',
                    'Change in address', 'Change of email', 'Change of phone number', 'Change of signature', 'Change of residential address',
                ], self::R),
            ]),

            'NDPA Compliance Audit Return' => $this->form([
                ...$this->companyDetail(),
                $this->sel('registered_data_processor', 'Are you a registered data processor on NDPC?', ['Yes', 'No', 'Not sure'], self::R + ['section' => 'NDPA audit return']),
                $this->num('department_count', 'Number of departments in the company', self::R),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | BUSINESS TECHNOLOGY
     |------------------------------------------------------------------ */

    private function techForms(): array
    {
        $contact = fn () => [
            ...$this->contact('Contact person', 'Contact'),
            $this->t('business_name', 'Business name', ['prefill' => 'proposed_name']),
        ];
        $sensitive = $this->ms('data_types', 'Data types involved', ['Customer', 'Employee', 'Financial', 'Operational'], ['other' => true, 'help' => 'Flag any sensitive data.']);

        return [
            'Business Process Automation' => $this->form([
                ...$contact(),
                $this->ta('process_description', 'Process to automate', self::R + ['help' => 'Describe the process from start to finish', 'section' => 'The process']),
                $this->ms('current_method', 'Current method', ['Paper', 'Email', 'Spreadsheet', 'Manual entry', 'Existing software', 'Mixed']),
                $this->ms('main_problem', 'Main problem', ['Delays', 'Repeated data entry', 'Errors', 'Approval bottlenecks', 'Lack of visibility'], ['other' => true]),
                $this->t('frequency_volume', 'Frequency and volume', ['help' => 'Daily/weekly/monthly; estimated requests or records per period']),
                $this->t('people_involved', 'People / departments involved', ['help' => 'Roles and number of users']),
                $this->ta('systems_involved', 'Systems involved', ['help' => 'Software names, versions and integrations — never passwords or API secrets']),
                $this->ta('trigger_and_output', 'Trigger and desired output', ['help' => 'What starts the process, what should happen automatically, and what output is required?']),
                $this->ta('approval_rules', 'Approval / exception rules', ['help' => 'Who approves, and what must be escalated to a person?']),
                $this->ms('notifications_reports', 'Notifications / reports', ['Alerts', 'Dashboards', 'Audit trail', 'Exports']),
                $sensitive,
                $this->ta('current_impact', 'Current impact', ['help' => 'Optional time, error or cost estimates']),
                $this->ta('success_criteria', 'Success criteria', ['help' => 'How will you judge the solution a success?']),
                $this->t('timeline_budget', 'Timeline / budget', ['help' => 'Preferred date, dependencies and optional budget range']),
                $this->sel('support_expectation', 'Support expectation', ['Handover', 'Training', 'Ongoing maintenance', 'Unsure']),
            ], [
                $this->doc('process_map', 'Process map, if you have one'),
                $this->doc('screenshots', 'Screenshots (redact personal/confidential data)'),
                $this->doc('sample_forms', 'Sample blank forms/templates and a list of current systems'),
            ]),

            'ERP Implementation' => $this->form([
                ...$contact(),
                $this->sel('project_type', 'Project type', ['New ERP', 'Existing ERP rollout', 'Migration', 'Additional modules', 'Integration', 'Optimisation'], self::R + ['section' => 'Project']),
                $this->ta('current_systems', 'Current systems', ['help' => 'ERP name/version or none; accounting, HR, inventory, sales and operations tools']),
                $this->ta('business_size', 'Business size', ['help' => 'Employees, users, branches, warehouses and legal entities']),
                $this->ta('industry_workflows', 'Industry and key workflows'),
                $this->ms('modules', 'Modules required', ['Finance', 'Inventory', 'Procurement', 'Sales / CRM', 'HR / payroll', 'Manufacturing', 'Projects', 'Reporting'], ['other' => true]),
                $this->ta('key_requirements', 'Key requirements', ['help' => 'Must-have functions, approvals, reports and dashboards']),
                $this->ta('data_migration', 'Data migration', ['help' => 'Source systems, approximate record volume, years of history and data quality']),
                $this->ms('integrations', 'Integrations', ['Banking / payment', 'POS', 'Ecommerce', 'Payroll', 'CRM', 'Tax', 'Logistics'], ['other' => true]),
                $this->sel('hosting', 'Hosting preference', ['Cloud', 'On-premises', 'Hybrid', 'Needs advice']),
                $this->ta('user_access', 'User access / controls', ['help' => 'Roles, approvals, segregation of duties, MFA/SSO needs']),
                $this->ta('reporting_compliance', 'Reporting / compliance', ['help' => 'Audit trail, Nigerian tax/payroll or sector-specific outputs']),
                $this->t('go_live', 'Downtime / go-live', ['help' => 'Preferred window and acceptable downtime']),
                $this->ta('training', 'Training / change management', ['help' => 'User groups, training needs and internal project owner']),
                $this->t('budget_decision', 'Budget / decision process', ['help' => 'Optional range, decision-maker and target date']),
                $this->t('support', 'Support', ['help' => 'Hypercare, maintenance, SLA and support hours']),
            ], [
                $this->doc('workflow_diagrams', 'High-level workflow diagrams'),
                $this->doc('sample_exports', 'Anonymised sample exports and current module inventory'),
                $this->doc('technical_docs', 'Relevant technical documentation'),
            ]),

            'Point of Sale (POS) System' => $this->form([
                ...$contact(),
                $this->sel('business_type', 'Business type', ['Retail', 'Restaurant', 'Salon', 'Pharmacy', 'Supermarket', 'Services'], self::R + ['other' => true, 'section' => 'Business']),
                $this->ta('locations', 'Business locations', ['help' => 'Number of branches and addresses']),
                $this->sel('sales_method', 'Current sales method', ['Manual receipts', 'Spreadsheet', 'Existing POS', 'Ecommerce'], ['other' => true]),
                $this->sel('requirement', 'Requirement', ['Hardware', 'Software', 'Payment terminal', 'Inventory + sales', 'Multi-branch', 'Complete solution', 'Unsure'], ['section' => 'What you need']),
                $this->ms('payment_methods', 'Payment methods', ['Cash', 'Card', 'Transfer', 'USSD', 'QR', 'Online'], ['other' => true]),
                $this->t('transaction_volume', 'Transaction volume', ['help' => 'Estimated daily transactions and average transaction value']),
                $this->t('products_stock', 'Products / stock', ['help' => 'Approximate SKUs, variants, barcodes, batch/expiry needs']),
                $this->ta('operations', 'Operations', ['help' => 'Tills, shifts, returns/refunds, discounts, loyalty, customer accounts']),
                $this->ms('reports', 'Reports', ['Daily sales', 'Cashier reconciliation', 'Inventory', 'Profit / margin', 'Tax', 'Branch reports']),
                $this->ta('existing_hardware', 'Existing hardware', ['help' => 'Phone/tablet/computer, printer, barcode scanner, cash drawer, terminal and models']),
                $this->ta('connectivity_power', 'Connectivity / power', ['help' => 'Internet reliability, offline requirement and backup power']),
                $this->ta('payment_provider', 'Payment provider', ['help' => 'Existing provider/merchant account, or need for referral/setup assistance']),
                $this->ta('integrations', 'Integrations', ['help' => 'Accounting/ERP, ecommerce, inventory, delivery or other']),
                $this->ta('user_roles', 'User roles / controls', ['help' => 'Cashier / manager / admin, approvals, voids, refunds and shift reconciliation']),
                $this->t('go_live_training', 'Go-live / training', ['help' => 'Desired date, staff count, training and support needs']),
                $this->t('budget', 'Budget', ['help' => 'Optional range — say whether hardware should be included']),
            ], [
                $this->doc('hardware_photos', 'Photos or list of existing hardware'),
                $this->doc('product_catalogue', 'Product catalogue template (remove sensitive data)'),
                $this->doc('sample_reports', 'Branch list and sample reports'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | DIGITAL MARKETING
     |------------------------------------------------------------------ */

    private function marketingForms(): array
    {
        $brand = fn (bool $required = true) => $this->t('business_name', 'Business / brand name', ($required ? self::R : []) + ['prefill' => 'proposed_name', 'section' => 'Business information']);
        $website = fn () => $this->t('website_url', 'Website URL', ['prefill' => 'proposed_domain']);
        $platformsBudget = ['Facebook', 'Instagram', 'Google Search', 'Google Display', 'YouTube', 'LinkedIn'];

        return [
            'Social Media Management (Monthly)' => $this->form([
                $brand(),
                $this->ta('business_description', 'Tell us briefly about your business. What do you offer, and who do you serve?', self::R),
                $this->ta('social_goals', 'What are your main goals for social media?', self::R),
                $this->ta('existing_handles', 'Existing website / social handles, if any'),
                $this->ta('challenges', 'What are your biggest challenges with social media right now?'),
                $this->ta('success_looks_like', 'What would success look like for your business after 3–6 months?'),
            ], [
                $this->doc('brand_assets', 'Logo / brand assets, if available'),
            ]),

            'SEO Optimization (Monthly)' => $this->form([
                $brand(),
                $website(),
                $this->ta('business_offer', 'What does your business offer?'),
                $this->ta('seo_products', 'What products/services do you want to promote through SEO?'),
                $this->ta('target_audience', 'Who is your target audience?'),
                $this->ms('seo_goals', 'What are your main SEO goals?', ['Increase website traffic', 'Improve Google rankings', 'Generate more leads', 'Increase online visibility', 'Promote specific products/services', 'Local search visibility'], ['other' => true, 'section' => 'SEO goals']),
                $this->t('target_locations', 'Which locations do you want to target?', ['help' => 'e.g. Lagos, Abuja, Nigeria, UK']),
                $this->ta('keywords', 'Are there specific keywords you already want to rank for?'),
                $this->sel('previous_seo', 'Have you previously worked on SEO for this website?', self::YES_NO_UNSURE),
                $this->t('website_manager', 'Who currently manages your website?'),
                $this->ta('other_notes', 'Anything else we should know about your SEO goals?'),
            ]),

            'Paid Advertising' => $this->form([
                $brand(),
                $website(),
                $this->ta('advertised_offer', 'What products or services are you advertising?', self::R),
                $this->ta('target_audience', 'Who is your target audience?', self::R),
                $this->ms('ad_platforms', 'Which platforms would you like to advertise on?', $platformsBudget, self::R + ['other' => true, 'section' => 'Advertising']),
                $this->ms('ad_goal', 'What is the main goal of your advertising campaign?', ['Generate leads', 'Increase sales', 'Website traffic', 'WhatsApp enquiries', 'App downloads', 'Brand awareness'], self::R + ['other' => true]),
                $this->t('target_locations', 'Which location(s) do you want to target?', self::R),
                $this->sel('has_ad_account', 'Do you currently have an advertising account?', self::YES_NO_UNSURE),
                $this->sel('ran_ads_before', 'Have you run ads before?', ['Yes', 'No']),
                $this->ta('past_ad_results', 'What was your experience / results?', $this->when('ran_ads_before', 'Yes')),
                $this->monthlyBudget('ad_budget', true),
                $this->sel('has_creatives', 'Do you have existing ad creatives?', ['Yes', 'No']),
            ], [
                $this->doc('ad_creatives', 'Existing creatives / brand assets'),
            ]),

            'Email Marketing' => $this->form([
                $brand(),
                $this->ta('business_offer', 'What does your business offer?'),
                $this->ms('email_goal', 'What is the main goal of your email marketing?', ['Generate sales', 'Generate leads', 'Customer retention', 'Newsletters', 'Promotions', 'Product/service updates'], ['other' => true, 'section' => 'Email setup']),
                $this->sel('email_platform', 'Do you currently have an email marketing platform?', ['Mailchimp', 'Brevo', 'HubSpot', 'Klaviyo', 'No'], ['other' => true]),
                $this->sel('has_list', 'Do you already have an email list?', ['Yes', 'No']),
                $this->t('list_size', 'Approximately how many contacts are on your email list?', $this->when('has_list', 'Yes')),
                $this->ms('email_types', 'What type of emails would you like to send?', ['Newsletters', 'Promotional emails', 'Welcome emails', 'Product/service updates', 'Follow-up emails', 'Automated email sequences'], ['other' => true]),
                $this->sel('has_templates', 'Do you have existing email templates or brand guidelines?', ['Yes', 'No']),
                $this->ta('other_notes', 'Anything else you’d like us to know?'),
            ], [
                $this->doc('brand_assets', 'Relevant brand assets'),
            ]),

            'Content Marketing' => $this->form([
                $brand(),
                $this->ta('business_description', 'Tell us about your business', self::R),
                $this->ta('promote', 'What products/services are you looking to promote?', self::R),
                $this->ms('content_goals', 'What do you want your content to achieve?', ['Build awareness', 'Educate your audience', 'Generate leads', 'Increase sales', 'Build authority', 'Increase engagement', 'Drive website traffic'], self::R + ['other' => true, 'section' => 'Content goals']),
                $this->ta('target_audience', 'Who is your target audience?', self::R),
                $this->ms('content_formats', 'Which content formats are you interested in?', ['Social media posts', 'Carousels', 'Blog articles', 'Website content', 'Email content', 'Videos / scripts', 'Infographics'], ['other' => true]),
                $this->ta('topics', 'What topics should your content focus on?', self::R),
                $this->sel('has_existing_content', 'Do you have existing content or references you’d like us to work with?', ['Yes', 'No']),
                $this->t('style_references', 'Specific brands/pages whose content style you like'),
                $this->ta('other_notes', 'Anything else you’d like us to know?'),
            ], [
                $this->doc('existing_content', 'Existing content / brand materials'),
            ]),

            'Social Media Kit' => $this->form([
                $this->t('business_name', 'Business / brand name', self::R + ['prefill' => 'proposed_name', 'section' => 'Brand information']),
                $this->ta('business_description', 'What does your business do?', self::R),
                $this->ms('platforms', 'Which social media platforms is the kit for?', ['Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'X'], self::R + ['other' => true]),
                $this->ms('kit_contents', 'What do you need included in your social media kit?', ['Profile picture / logo', 'Cover / banner', 'Post templates', 'Story templates', 'Highlight covers'], self::R + ['other' => true]),
                $this->sel('has_guidelines', 'Do you have existing brand guidelines?', ['Yes', 'No']),
                $this->t('brand_colours', 'Preferred brand colours'),
                $this->ta('design_style', 'Do you have a preferred design style?'),
                $this->ta('design_references', 'Examples / references of designs you like', ['help' => 'Paste links or describe them; upload images below']),
                $this->ta('other_notes', 'Anything else you’d like included?'),
            ], [
                $this->doc('logo_assets', 'Your logo and existing brand assets', true),
                $this->doc('design_references', 'Examples/references of designs you like'),
            ]),

            'Full Digital Marketing Package' => $this->form([
                $this->t('business_name', 'Business / brand name', self::R + ['prefill' => 'proposed_name', 'section' => 'Business information']),
                $this->ta('business_description', 'Tell us about your business — what do you offer, and who do you serve?', self::R),
                $website(),
                $this->ta('existing_handles', 'Existing social media handles'),
                $this->ms('marketing_goals', 'What are your main goals for digital marketing?', ['Build brand awareness', 'Generate leads', 'Increase sales', 'Grow online presence', 'Increase website traffic', 'Improve customer engagement'], self::R + ['other' => true, 'section' => 'Marketing goals']),
                $this->ta('target_audience', 'Who is your target audience?', self::R),
                $this->t('target_locations', 'Which locations do you want to target?', self::R),
                $this->ta('challenges', 'What are your biggest marketing challenges right now?'),
                $this->ms('focus_areas', 'Which areas would you like our team to focus on?', ['Social Media Management & Marketing', 'SEO', 'Paid Advertising', 'Email Marketing', 'Content Marketing'], self::R + ['other' => true, 'section' => 'Digital marketing services', 'help' => 'Even with the full package, this tells us what to prioritise.']),
                $this->sel('has_guidelines', 'Do you have existing brand guidelines?', ['Yes', 'No'], ['section' => 'Brand & content']),
                $this->ms('content_types', 'What type of content would you like to focus on?', ['Educational', 'Promotional', 'Storytelling', 'Product/Service', 'Testimonials', 'Industry insights'], ['other' => true]),
                $this->sel('plans_paid_ads', 'Do you plan to run paid advertising?', self::YES_NO_UNSURE, ['section' => 'Advertising']),
                $this->monthlyBudget('ad_budget') + $this->whenAny('plans_paid_ads', ['Yes', 'Not sure']),
                $this->ta('success_looks_like', 'What would success look like for your business in the next 3–6 months?', self::R),
                $this->ta('other_notes', 'Is there anything else you’d like our team to know?'),
            ], [
                $this->doc('logo_assets', 'Your logo and brand assets', true),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | BUSINESS GROWTH & ADVISORY
     |------------------------------------------------------------------ */

    private function growthForms(): array
    {
        $who = fn () => [
            ...$this->contact('Contact person', 'Contact'),
            $this->t('business_name', 'Business name', ['prefill' => 'proposed_name']),
        ];

        return [
            'Business Development Support' => $this->form([
                ...$who(),
                $this->ms('support_needed', 'What best describes the support needed?', ['Lead generation', 'Partnership development', 'Market entry', 'Proposal / profile support', 'Sales process', 'Customer acquisition', 'Business development plan'], self::R + ['other' => true, 'section' => 'Your request']),
                $this->ta('offer_and_customer', 'What product/service do you offer, and who is your target customer?', self::R),
                $this->t('geographic_market', 'What geographic market do you serve or want to enter?'),
                $this->sel('pipeline', 'What is the current customer / lead pipeline?', ['None', 'Informal', 'Tracked in spreadsheet / CRM'], ['other' => true]),
                $this->ta('tried_before', 'What have you already tried, and what results did you see?'),
                $this->ta('objective', 'What is the primary objective and how will success be measured?', self::R),
                $this->ms('deliverable', 'Which deliverable do you expect?', ['Consultation', 'Action plan', 'Prospect list', 'Outreach materials', 'Partnership approach'], ['other' => true]),
                $this->sel('third_party_contact', 'Does the work involve contacting third parties or sending messages on your behalf?', ['Yes', 'No']),
                $this->ta('contact_channels', 'Which channels, and what is the approval process?', $this->when('third_party_contact', 'Yes')),
                $this->ms('materials_available', 'What materials can you provide?', ['Company profile', 'Service catalogue', 'Price list', 'Pitch deck', 'Existing proposal', 'Analytics'], ['other' => true]),
                $this->dt('target_date', 'Target completion date'),
            ]),

            'Business Growth' => $this->form([
                ...$who(),
                $this->ms('growth_meaning', 'What does growth mean for your business over the next 6–12 months?', ['Revenue', 'Customers', 'Locations', 'Products', 'Team', 'Exports', 'Investment'], self::R + ['other' => true, 'section' => 'Your goals']),
                $this->sel('revenue_band', 'Current monthly / annual revenue band', ['Under ₦500,000 / month', '₦500,000–₦2m / month', '₦2m–₦10m / month', 'Over ₦10m / month', 'Prefer not to say'], ['help' => 'Optional — ranges are fine.']),
                $this->ta('customer_segments', 'What are your main customer segments and strongest sales channels?'),
                $this->ta('capacity', 'What is your current capacity to fulfil more orders?'),
                $this->ta('barriers', 'What are the three biggest barriers to growth?', self::R),
                $this->ms('growth_route', 'Which growth route are you considering?', ['New market', 'New product / service', 'Pricing', 'Sales / marketing', 'Partnerships', 'Digital channels', 'Funding readiness'], ['other' => true]),
                $this->ta('resources', 'What budget or resources can you commit to implementation?'),
                $this->ms('expected_output', 'Which output do you expect?', ['Growth diagnostic', 'Action plan', 'Growth roadmap', 'Advisory session'], ['other' => true]),
                $this->ta('kpis', 'What KPIs do you currently track, if any?'),
                $this->ta('constraints', 'Are there regulatory, licensing, staffing, supply or cash-flow constraints that could affect expansion?'),
            ]),

            'Business Process Improvement' => $this->form([
                ...$who(),
                $this->sel('process_area', 'Which process needs improvement?', ['Sales', 'Customer service', 'Order fulfilment', 'Procurement', 'Inventory', 'Finance / admin', 'HR', 'Reporting', 'Operations'], self::R + ['other' => true, 'section' => 'The process']),
                $this->ta('process_description', 'Describe the current process from start to finish', self::R),
                $this->ta('process_owner', 'Who owns the process and which roles/teams participate?'),
                $this->ms('common_problem', 'What problem occurs most often?', ['Delays', 'Errors', 'Duplication', 'High cost', 'Poor visibility', 'Customer complaints', 'Compliance risk'], ['other' => true]),
                $this->t('frequency_volume', 'How often does the process run, and roughly how many cases/transactions does it handle?'),
                $this->ta('baseline', 'Current turnaround time, error rate, cost or other baseline measures, if known'),
                $this->ms('tools', 'Which software/tools are used today?', ['Spreadsheets', 'Accounting system', 'CRM', 'ERP', 'POS', 'Messaging apps', 'Paper'], ['other' => true]),
                $this->ms('sensitive_data', 'Does the process handle sensitive or confidential information?', ['Personal data', 'Payment data', 'Health data', 'Other confidential data', 'None']),
                $this->ta('constraints', 'What constraints must be preserved?', ['help' => 'Budget, staff capacity, existing systems, approvals, regulatory requirements']),
                $this->ms('expected_output', 'What output is expected?', ['Process map', 'Gap analysis', 'Recommendations', 'Standard operating procedure', 'Implementation support'], ['other' => true]),
                $this->t('approver', 'Who will approve the proposed changes?'),
            ]),

            'Business Strategy' => $this->form([
                ...$who(),
                $this->ta('strategic_challenge', 'What strategic decision or challenge prompted this request?', self::R + ['section' => 'Context']),
                $this->ta('mission_offer_advantage', 'What is the business’s mission, current offer and competitive advantage?'),
                $this->ta('markets_competitors', 'What are the priority markets, customer segments and competitors?'),
                $this->sel('time_horizon', 'What time horizon should the strategy cover?', ['12 months', '3 years', '5 years'], ['other' => true]),
                $this->ta('objectives', 'What are the top objectives and how will success be measured?', self::R),
                $this->ta('capabilities', 'What internal capabilities, assets and constraints should be considered?'),
                $this->ta('available_data', 'What financial, customer, operational or market data is available?'),
                $this->ta('options_considered', 'What options are currently under consideration, and what decisions have already been made?'),
                $this->ta('decision_makers', 'Who are the decision-makers and who must approve the final strategy?'),
                $this->ms('deliverables', 'What deliverables are expected?', ['Strategy workshop', 'Market / competitor assessment', 'Strategic options', 'Written strategy', 'Implementation roadmap', 'KPI framework', 'Board presentation'], ['other' => true]),
                $this->t('deadline_budget', 'Target deadline and indicative budget range'),
                $this->ta('confidentiality', 'Are there confidentiality, conflict-of-interest or restricted-access requirements?'),
            ]),

            'Business Development Publication' => $this->form([
                ...$who(),
                $this->sel('publication_type', 'What kind of publication do you need?', ['Company profile', 'Capability statement', 'Business proposal', 'Industry article', 'Newsletter', 'Case study', 'Annual report', 'Research report', 'E-book', 'Press release'], self::R + ['other' => true, 'section' => 'The publication']),
                $this->ta('purpose_audience', 'What is the publication’s purpose and intended audience?', self::R),
                $this->ms('distribution', 'Where will it be published or distributed?', ['Website', 'Social media', 'Email', 'Print', 'Third-party publication', 'Internal use'], ['other' => true]),
                $this->ta('format_requirements', 'What length, format, language and tone are required?'),
                $this->ms('work_needed', 'What do you need us to do?', ['Writing', 'Editing', 'Design / layout', 'Printing', 'Publishing / distribution'], ['help' => 'Choose a combination if needed.']),
                $this->ta('source_material', 'What source material, data, interviews, quotations or images will be supplied?'),
                $this->t('content_owner', 'Who owns the content and who has authority to approve publication?'),
                $this->ta('claims_to_verify', 'Are there claims, statistics, customer stories, testimonials, logos or third-party materials that need fact-checking or permission?'),
                $this->sel('regulated_claims', 'Does it include claims about financial returns, regulated products, health, investment, public contracts or government endorsement?', ['Yes', 'No', 'Not sure']),
                $this->t('deadline_print_budget', 'Deadline, print quantity (if applicable), distribution territory and budget'),
                $this->t('final_signoff', 'Who will give final written sign-off?'),
            ]),
        ];
    }

    /* ------------------------------------------------------------------
     | INTERNATIONAL TRADE & EXPORT
     |------------------------------------------------------------------ */

    private function exportForms(): array
    {
        $applicant = fn (string $nameLabel = 'Legal name') => [
            $this->t('business_name', $nameLabel, self::R + ['prefill' => 'proposed_name', 'section' => 'Applicant']),
            $this->t('cac_rc_number', 'CAC registration number'),
            $this->t('full_name', 'Contact person', self::R + ['prefill' => 'user.name']),
            $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
            $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
        ];
        $deadline = fn (string $label = 'Target date') => [
            $this->dt('target_date', $label),
            $this->t('target_date_reason', 'Reason for the date'),
        ];

        return [
            'NEPC Registration' => $this->form([
                $this->sel('applicant_type', 'Applicant type', ['Business name', 'Limited company', 'Cooperative', 'Individual'], self::R + ['other' => true, 'help' => 'We confirm accepted applicant types with NEPC.']),
                $this->t('business_name', 'Registered business name', self::R + ['prefill' => 'proposed_name', 'help' => 'Exactly as shown on your CAC documents', 'section' => 'Business']),
                $this->t('cac_rc_number', 'CAC registration number'),
                $this->dt('cac_date', 'Incorporation / registration date'),
                $this->t('full_name', 'Contact person', self::R + ['prefill' => 'user.name', 'section' => 'Contact']),
                $this->t('contact_role', 'Role'),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->ta('business_address', 'Business address', ['help' => 'Registered and operating address', 'section' => 'Export profile']),
                $this->sel('business_activity', 'Business activity', ['Producer', 'Manufacturer', 'Processor', 'Trader', 'Aggregator'], ['other' => true]),
                $this->ta('products', 'Products intended for export', ['help' => 'Product names, form/grade, packaging and intended use']),
                $this->ta('target_markets', 'Target markets', ['help' => 'Countries and intended buyers/importers, if known']),
                $this->sel('export_experience', 'Export experience', ['First-time exporter', 'Previously exported']),
                $this->ta('export_history', 'Products, years and destinations', $this->when('export_experience', 'Previously exported')),
                $this->sel('nepc_status', 'Existing NEPC number / certificate', ['New', 'Renewal', 'Update', 'Lost copy', 'Unsure']),
                $this->t('nepc_details', 'NEPC number and details', $this->whenAny('nepc_status', ['Renewal', 'Update', 'Lost copy'])),
                $this->ta('export_readiness', 'Export readiness', ['help' => 'Production capacity, sourcing, packaging, quality certifications and export plan']),
                $this->ta('prior_applications', 'Prior applications or queries', ['help' => 'Reference, outcome and deadlines']),
                ...$deadline('Required date'),
            ], [
                $this->doc('cac_documents', 'CAC registration/incorporation documents and current company particulars'),
                $this->doc('applicant_id', 'Applicant identity / authorisation documents, where required by the current NEPC process'),
                $this->doc('existing_nepc', 'Existing NEPC certificate/number or previous correspondence, if applicable'),
                $this->doc('product_list', 'Product list and basic product descriptions'),
            ]),

            'NAFDAC Advisory Support' => $this->form([
                $this->sel('applicant_kind', 'Product owner / applicant', ['Individual', 'Organisation'], self::R + ['section' => 'Applicant']),
                ...$applicant('Company legal name'),
                $this->ta('business_address', 'Address'),
                $this->t('business_activity', 'Business activity'),
                $this->sel('product_type', 'Product type', ['Food', 'Drug', 'Cosmetic', 'Medical device', 'Chemical', 'Packaged water', 'Unsure'], self::R + ['other' => true, 'section' => 'Product']),
                $this->ta('product_details', 'Product details', ['help' => 'Name, ingredients/composition, intended use, claims, form and pack size']),
                $this->ta('manufacturing_details', 'Manufacturing details', ['help' => 'Manufacturer name, country, facility address, and whether locally made or imported']),
                $this->sel('supply_chain_role', 'Role in supply chain', ['Manufacturer', 'Importer', 'Distributor', 'Exporter', 'Brand owner', 'Agent']),
                $this->ms('regulatory_request', 'Regulatory request', ['Product registration', 'Import permit', 'Export documentation', 'Label review', 'Facility inspection', 'Classification', 'Query response'], ['other' => true]),
                $this->sel('nafdac_status', 'Current NAFDAC status', ['Not started', 'Application in progress', 'Registered', 'Expired', 'Queried', 'Refused', 'Unsure']),
                $this->sel('target_route', 'Target market and route', ['Nigeria domestic market', 'Export from Nigeria', 'Import into Nigeria'], ['other' => true]),
                $this->ta('label_claims', 'Label and claims', ['help' => 'Are labels/artwork available? Any health, therapeutic or performance claims?']),
                $this->ta('prior_correspondence', 'Prior correspondence', ['help' => 'Registration number, query, inspection report, deadline or refusal']),
                ...$deadline('Target timeline'),
            ], [
                $this->doc('product_specification', 'Product specification and ingredient/composition list'),
                $this->doc('label_artwork', 'Label/artwork and product claims, if available'),
                $this->doc('manufacturer_certificates', 'Manufacturer/facility details and existing certificates, where relevant'),
                $this->doc('nafdac_correspondence', 'Existing NAFDAC number, application correspondence, inspection report or query, if applicable'),
            ]),

            'Eligibility Assessment' => $this->form([
                $this->t('business_name', 'Applicant legal name', self::R + ['prefill' => 'proposed_name', 'section' => 'Applicant']),
                $this->t('cac_rc_number', 'CAC number'),
                $this->sel('entity_type', 'Entity type', ['Business name', 'Limited company', 'Partnership'], ['other' => true]),
                $this->ta('ownership', 'Ownership'),
                $this->t('full_name', 'Contact person', self::R + ['prefill' => 'user.name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->t('proposed_zone', 'Proposed zone', ['help' => 'Named Free Trade Zone if known; otherwise your preferred state/location', 'section' => 'Project']),
                $this->sel('business_activity', 'Business activity', ['Manufacturing', 'Processing', 'Assembly', 'Warehousing', 'Trading', 'Logistics', 'Services'], ['other' => true]),
                $this->ta('project_summary', 'Project summary', ['help' => 'What will be done inside the zone and what outputs/products will be produced or traded?']),
                $this->ta('investment_scale', 'Investment and scale', ['help' => 'Estimated investment range, project phases, staffing and facility needs']),
                $this->ta('products_materials', 'Products / materials', ['help' => 'Inputs, finished products, origin, intended markets and HS codes if known']),
                $this->ms('trade_flows', 'Trade flows', ['Imports into the zone', 'Sales within Nigeria', 'Exports', 'Transfers to customs territory', 'Re-exports']),
                $this->sel('current_status', 'Current status', ['Idea', 'Existing operating business', 'New project', 'Existing zone operator']),
                $this->ta('facility_requirements', 'Land / facility requirements', ['help' => 'Plot, factory, warehouse, office, utilities and estimated size']),
                $this->ta('existing_approvals', 'Existing approvals', ['help' => 'CAC, sector licences, environmental/HSE or other approvals, where applicable']),
                $this->ta('zone_history', 'Zone contact or application history', ['help' => 'Prior meetings, application references, guidance or refusals']),
                ...$deadline('Investment or contract deadline'),
            ], [
                $this->doc('cac_ownership', 'CAC and ownership details'),
                $this->doc('business_plan', 'Business plan / project concept and high-level investment/operations summary'),
                $this->doc('product_trade_list', 'Product and trade-flow list'),
                $this->doc('existing_licenses', 'Existing licences/permits and correspondence, if relevant'),
            ]),

            'Documentation Support' => $this->form([
                $this->t('zone_name', 'Selected zone and authority', self::R + ['help' => 'Name of zone, regulator/zone operator and contact if known', 'section' => 'Zone']),
                $this->t('business_name', 'Applicant legal name', self::R + ['prefill' => 'proposed_name', 'section' => 'Applicant']),
                $this->t('cac_rc_number', 'CAC number'),
                $this->ta('business_address', 'Address'),
                $this->t('full_name', 'Authorised contact', self::R + ['prefill' => 'user.name']),
                $this->em('email', 'Email address', self::R + ['prefill' => 'user.email']),
                $this->ph('phone', 'Phone number', self::R + ['prefill' => 'user.phone']),
                $this->sel('application_stage', 'Application stage', ['Pre-application', 'New application', 'Renewal', 'Change / update', 'Additional activity', 'Query response'], ['section' => 'Application']),
                $this->ta('documents_available', 'Documents already available', ['help' => 'Checklist of documents, dates and expiry status']),
                $this->ta('documents_missing', 'Documents missing', ['help' => 'Known gaps and reasons']),
                $this->ta('project_summary', 'Project / activity summary', ['help' => 'Proposed activity, products, processes, facility and trade flows']),
                $this->ta('ownership_changes', 'Ownership / management changes', ['help' => 'Any recent changes to directors, shareholders, ownership or address?']),
                $this->ta('regulator_comments', 'Existing regulator comments', ['help' => 'Queries, deadlines, prior rejection or requests for additional documents']),
                ...$deadline('Required submission date'),
                $this->t('authorised_signatory', 'Authorised signatory', ['help' => 'Name and role — final declarations are approved by you']),
            ], [
                $this->doc('cac_ownership', 'CAC and ownership documents relevant to the selected zone/application'),
                $this->doc('business_project_plan', 'Business/project plan, process description, investment information and facility details'),
                $this->doc('sector_documents', 'Sector licences, HSE/environmental documents, tax/customs records or technical plans, only where required'),
                $this->doc('previous_application', 'Previous application pack, official checklist, correspondence and approvals, if any'),
            ]),

            'Permit Application' => $this->form([
                $this->t('zone_name', 'Zone and administering authority', self::R + ['help' => 'The exact Free Trade Zone and its authority', 'section' => 'Zone']),
                $this->t('permit_requested', 'Permit / approval requested', ['help' => 'Official name if known; otherwise describe the activity']),
                ...$applicant('Applicant legal name'),
                $this->ta('business_address', 'Address'),
                $this->t('authorised_signatory', 'Authorised signatory'),
                $this->sel('application_type', 'Application type', ['New', 'Renewal', 'Variation', 'Additional activity', 'Replacement', 'Query response'], ['section' => 'Application']),
                $this->ta('activity_products', 'Business activity and products', ['help' => 'Detailed activity and products/materials handled']),
                $this->ta('facility_details', 'Facility / site details', ['help' => 'Address, lease/plot status, capacity and site status']),
                $this->ta('other_approvals', 'Other approvals', ['help' => 'Sector, environmental, HSE, customs, product or operating approvals held or pending']),
                $this->ta('application_history', 'Application history', ['help' => 'Prior permit, number, status, expiry date, queries or refusal']),
                $this->sel('checklist_known', 'Do you know the official checklist and fee?', ['Yes', 'No']),
                $this->ta('checklist_source', 'Where can we find it?', ['help' => 'Upload it below or describe the source'] + $this->when('checklist_known', 'Yes')),
                ...$deadline('Deadline'),
            ], [
                $this->doc('permit_checklist', 'Official permit checklist and prior correspondence'),
                $this->doc('cac_project_info', 'CAC documents and project/facility information'),
                $this->doc('existing_permit', 'Existing permit/approval and other sector approvals, where relevant'),
                $this->doc('technical_evidence', 'Technical, environmental, HSE or customs evidence, only if required for the identified permit'),
            ]),

            'Trade License' => $this->form([
                $this->t('zone_name', 'Zone name and operator', self::R + ['section' => 'Zone']),
                ...$applicant('Applicant legal name'),
                $this->ta('business_address', 'Address'),
                $this->sel('trading_activity', 'Trading activity', ['Wholesale', 'Retail', 'Import', 'Export', 'Warehousing', 'Distribution'], ['other' => true, 'section' => 'Trade']),
                $this->ta('products_traded', 'Products traded', ['help' => 'Product names, origin, HS codes if known, storage/handling needs and destination markets']),
                $this->ta('trade_flows', 'Trade-flow description', ['help' => 'Supplier countries, goods entering the zone, sales inside the zone, transfers into Nigeria, exports/re-exports']),
                $this->t('license_name', 'Licence name / category', ['help' => 'Exact name if known; otherwise describe the business activity']),
                $this->sel('zone_status', 'Existing zone status', ['Prospective investor', 'Approved zone enterprise', 'Existing operator'], ['other' => true]),
                $this->ta('existing_license', 'Existing trade / operating licence', ['help' => 'Number, issue/expiry date and conditions, if applicable']),
                $this->ta('other_approvals', 'Other sector approvals', ['help' => 'NAFDAC, SON, customs, environmental or sector-specific approvals, where applicable']),
                $this->ta('application_history', 'Application history', ['help' => 'Prior queries or refusals']),
                ...$deadline('Requested date'),
            ], [
                $this->doc('cac_zone_approval', 'CAC and zone enterprise/approval details'),
                $this->doc('trade_flow_summary', 'Product list and trade-flow summary'),
                $this->doc('existing_trade_license', 'Existing trade licence, permit or zone approval, if applicable'),
                $this->doc('sector_documents', 'Other sector-specific documents, only after the relevant authority’s checklist is confirmed'),
            ]),

            'Product Compliance & Permits' => $this->form([
                ...$applicant('Applicant legal name'),
                $this->t('business_activity', 'Business activity'),
                $this->sel('supply_chain_role', 'Role in product chain', ['Manufacturer', 'Importer', 'Exporter', 'Distributor', 'Brand owner', 'Retailer', 'Agent'], ['section' => 'Product']),
                $this->t('product_name', 'Product name', self::R),
                $this->sel('product_category', 'Product category', ['Food', 'Cosmetic', 'Medical device', 'Electrical', 'Chemical', 'Textile', 'Machinery', 'Unsure'], ['other' => true]),
                $this->ta('composition', 'Composition / materials', ['help' => 'Ingredients, materials, specifications, intended use and product claims']),
                $this->ta('manufacturing_origin', 'Manufacturing origin', ['help' => 'Country, manufacturer and facility details']),
                $this->sel('destination', 'Destination / market', ['Nigeria domestic market', 'Export destination', 'Import destination'], ['other' => true]),
                $this->sel('product_status', 'Product status', ['New', 'Existing in market', 'Imported before', 'Exported before', 'Under regulator review']),
                $this->ta('existing_registrations', 'Existing registrations / certificates', ['help' => 'NAFDAC, SON, standards, test reports, permits, label approvals or other documents']),
                $this->ta('packaging_labelling', 'Packaging and labelling', ['help' => 'Label/artwork, language, claims, batch/lot and expiry details where applicable']),
                $this->ta('shipment_details', 'Shipment details', ['help' => 'Expected quantity, shipping mode, origin/destination and target date, if relevant']),
                $this->ta('regulator_communications', 'Regulator communications', ['help' => 'Inspection, query, seizure, refusal, warning or deadline']),
                $this->ms('requested_support', 'Requested support', ['Classification', 'Product registration', 'Import permit', 'Export documents', 'Standards testing', 'Label review'], ['other' => true]),
            ], [
                $this->doc('product_specification', 'Product specification, ingredient/material list and label artwork'),
                $this->doc('manufacturer_certificates', 'Manufacturer/factory details and certificates of analysis or test reports, if relevant'),
                $this->doc('existing_registrations', 'Existing registrations, standards certificates, permits and regulator correspondence'),
                $this->doc('shipment_documents', 'Import/export or shipment documents, only where necessary'),
            ]),
        ];
    }
}
