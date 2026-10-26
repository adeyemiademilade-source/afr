<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ServiceSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * Each entry carries `type_slug`, matched directly against
     * service_types.slug (see ServiceTypeSeeder) — replaces the old
     * enum-key + lookup-table indirection now that services.service_type
     * has been dropped in favour of the service_type_id FK.
     *
     * Prices below the "corporate services catalogue" divider are
     * placeholder estimates — no live pricing existed for these yet since
     * they were previously hardcoded copy in service-drop-down.jsx with no
     * price at all. Adjust via the admin services screen as needed.
     *
     * A subset of those are seeded with `price => null` instead of an
     * estimate, because a flat catalogue rate doesn't make sense for them
     * at all (regulator-set license/permit fees, "advisory"/"assessment"/
     * "custom" work scoped per client, or ad spend-driven marketing) — see
     * Service::hasFixedPrice(). Each is commented inline with why. This
     * mirrors what 2026_08_26_090000_make_price_nullable_on_services_table
     * added the column for, and the client order flow (New.tsx) already
     * renders "Quote after assessment" for any service priced null.
     * 'Consent-Driven Banking Referrals' is a deliberate exception: its
     * price is 0, not null — it's a real (free) fixed price, not a
     * quote-pending one, so it's left as-is.
     *
     * IMPORTANT: a null-priced service must never be attached to a
     * Package without a pivot `price_override` — see the guard in
     * Package::getComputedServicesTotalAttribute() and PackageSeeder.
     */
    public function run(): void
    {
        $typeIds = ServiceType::pluck('id', 'slug');

        $services = [
            // --- business_name ---
            [
                'type_slug' => 'business-name',
                'name' => 'CAC Name Search & Reservation',
                'description' => 'Availability check and reservation of your proposed business name with CAC.',
                'detailed_description' => 'We check up to two proposed names against the CAC register for conflicts with existing businesses or trademarks, then reserve the first available one in your name for 60 days. You\'ll get written confirmation of the reservation, giving you a locked-in window to complete the rest of your registration without the name being taken by someone else.',
                'price' => 10000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Two names checked', 'body' => 'We run both of your proposed names against the CAC register in one pass, so you have a backup ready if your first choice is taken.'],
                        ['title' => '60-day hold', 'body' => 'Once reserved, your name is locked in your favour for 60 days — enough runway to complete incorporation without racing the clock.'],
                        ['title' => 'Written confirmation', 'body' => 'You get formal proof of the reservation to share with co-founders, investors, or your bank ahead of full registration.'],
                    ],
                    'faqs' => [
                        ['q' => 'How long does the name check take?', 'a' => 'Most name checks and reservations come back within 24–48 hours, depending on CAC\'s current processing volume.'],
                        ['q' => 'What happens if both my proposed names are taken?', 'a' => 'We\'ll let you know right away so you can suggest alternatives — we don\'t charge again to re-run the check on a fresh pair of names within the same request.'],
                        ['q' => 'Does reserving a name register my business?', 'a' => 'No — this only holds the name for 60 days. You still need to complete a separate filing (business name or company incorporation) to actually register.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'business-name',
                'name' => 'Business Name Registration Filing',
                'description' => 'Preparation and filing of business name registration documents with CAC.',
                'detailed_description' => 'Once your name is reserved, we prepare and file the CAC business name application on your behalf, including the registration form, proprietor details, and business address. We track the filing through to approval and hand you the certified CAC certificate and status report, ready to open a business bank account or apply for permits.',
                'price' => 25000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Filed once your name is locked', 'body' => 'We pick up straight from your CAC name reservation, so there\'s no gap where the name could be claimed elsewhere before filing.'],
                        ['title' => 'Certificate you can bank on', 'body' => 'You receive the certified CAC certificate and status report — exactly what a bank or landlord will ask to see.'],
                        ['title' => 'One point of contact', 'body' => 'We handle proprietor details, business address, and the registration form as one filing, not several back-and-forth submissions.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need a name reservation first?', 'a' => 'Yes — if your name isn\'t already reserved, add CAC Name Search & Reservation first, or ask us to bundle both.'],
                        ['q' => 'How long does the filing take?', 'a' => 'Most business name filings clear within 1–2 weeks once we have your reserved name and proprietor details.'],
                        ['q' => 'Can I open a bank account with this certificate?', 'a' => 'Yes — the CAC certificate and status report are the standard documents banks require to open a business account.'],
                    ],
                ],
            ],

            // --- private_ltd ---
            [
                'type_slug' => 'private-limited-company',
                'name' => 'Memorandum & Articles of Association',
                'description' => 'Drafting of the MEMART for a private limited company.',
                'detailed_description' => 'We draft your company\'s MEMART — the constitutional document setting out its objects, share structure, and internal governance rules — based on your intended business activities and shareholding arrangement. The draft is reviewed with you before it\'s finalised, since this document underpins every future filing that touches share capital or director powers.',
                'price' => 20000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Drafted around your business', 'body' => 'Your objects clause, share structure, and governance rules are written to match what your company actually intends to do, not a generic template.'],
                        ['title' => 'Reviewed before it\'s filed', 'body' => 'You see the draft and sign off before anything goes to CAC, so there are no surprises baked into a document every future filing relies on.'],
                        ['title' => 'Foundation for everything after', 'body' => 'Getting the MEMART right up front avoids costly amendments later when you allot shares or change director powers.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is this included with incorporation filing?', 'a' => 'This can be ordered on its own or as part of Private Ltd Incorporation Filing — ask us to bundle if you haven\'t started incorporation yet.'],
                        ['q' => 'Can I change the MEMART later?', 'a' => 'Yes, but amendments require a separate CAC filing — see Corporate Structure Alteration if you need to change it after incorporation.'],
                        ['q' => 'How long does drafting take?', 'a' => 'A first draft is usually ready within a few business days of us receiving your business activities and shareholding details.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'private-limited-company',
                'name' => 'Private Ltd Incorporation Filing',
                'description' => 'End-to-end filing of incorporation documents for a private limited company.',
                'detailed_description' => 'End-to-end handling of your private limited company\'s CAC incorporation: preparing the incorporation forms, MEMART, statement of share capital, and director/shareholder particulars, then filing and tracking the application through to certificate issuance. You receive the CAC certificate of incorporation, status report, and TIN, so the company is ready to operate and open accounts.',
                'price' => 60000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Fully done for you', 'body' => 'We prepare every incorporation document — forms, MEMART, statement of share capital, director and shareholder particulars — so you\'re not deciphering CAC paperwork yourself.'],
                        ['title' => 'Tracked to certificate', 'body' => 'We follow the filing through CAC\'s queue and flag any query immediately, rather than leaving you to check status on your own.'],
                        ['title' => 'Bank-ready on completion', 'body' => 'You walk away with the certificate of incorporation, status report, and TIN — everything a bank or partner will ask for to open accounts or sign contracts.'],
                    ],
                    'faqs' => [
                        ['q' => 'How long does incorporation take?', 'a' => 'Typical turnaround is 1–2 weeks from when we receive all your director/shareholder documents, subject to CAC\'s processing times.'],
                        ['q' => 'Do I need a reserved name first?', 'a' => 'Yes — if you haven\'t reserved a name yet, add CAC Name Search & Reservation first; we can also bundle both if you\'re starting from scratch.'],
                        ['q' => 'What documents do I need to provide?', 'a' => 'Valid ID and passport photos for each director/shareholder, their signatures on the incorporation forms, and your proposed share allocation — we\'ll send a checklist once you order.'],
                        ['q' => 'Is the TIN included?', 'a' => 'Yes, your company\'s Tax Identification Number is obtained as part of this filing at no extra cost.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'private-limited-company',
                'name' => 'Share Certificate Preparation',
                'description' => 'Preparation of share certificates for company allottees.',
                'detailed_description' => 'We prepare formal share certificates for each allottee named in your company\'s incorporation or share allotment records, matching the shareholding percentages on file with CAC. Certificates are issued on request whenever new shares are allotted or transferred, giving shareholders documentary proof of ownership.',
                'price' => 15000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Matches your CAC records', 'body' => 'Certificates are prepared against the shareholding percentages already on file, so there\'s no mismatch with your official records.'],
                        ['title' => 'Issued on request', 'body' => 'Order certificates whenever new shares are allotted or transferred, rather than only at incorporation.'],
                        ['title' => 'Proof shareholders can hold onto', 'body' => 'Gives each allottee a formal, presentable document of ownership to keep or show investors and partners.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need this at incorporation?', 'a' => 'Not necessarily — some companies order certificates immediately, others only once shares are actually allotted or transferred.'],
                        ['q' => 'How many certificates can I request?', 'a' => 'One per allottee named in your incorporation or allotment records — let us know the full list when ordering.'],
                        ['q' => 'What if shares are transferred later?', 'a' => 'New certificates can be prepared for a fresh transfer once the transfer itself has been properly recorded.'],
                    ],
                ],
            ],

            // --- plc ---
            [
                'type_slug' => 'public-limited-company',
                'name' => 'PLC Incorporation Filing',
                'description' => 'Registration filing for a public limited company.',
                'detailed_description' => 'Registration filing for a public limited company, covering the additional CAC requirements a PLC carries over a private company — minimum share capital, statutory declarations, and the wider set of incorporation documents. We prepare and file the full application and follow it through to certificate issuance.',
                'price' => 150000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Handles the extra PLC requirements', 'body' => 'We prepare the wider set of statutory declarations and minimum share capital documentation a public limited company needs beyond a private one.'],
                        ['title' => 'Followed through to certificate', 'body' => 'The full application is tracked through CAC\'s process rather than left for you to chase.'],
                        ['title' => 'One filing, fully prepared', 'body' => 'Incorporation forms, declarations, and supporting documents are assembled together so nothing is submitted piecemeal.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from private limited incorporation?', 'a' => 'A PLC carries higher minimum share capital and additional statutory declarations that a private company doesn\'t require — this filing covers those extra steps.'],
                        ['q' => 'How long does PLC incorporation take?', 'a' => 'PLC filings generally take longer than private company filings given the extra documentation — we\'ll give you a firmer estimate once we see your shareholding structure.'],
                        ['q' => 'What do I need to provide?', 'a' => 'Director and shareholder particulars, proposed share capital, and your business objects — we\'ll send a full checklist once you order.'],
                    ],
                ],
            ],

            // --- llp ---
            [
                'type_slug' => 'limited-liability-partnership',
                'name' => 'LLP Partnership Agreement Drafting',
                'description' => 'Drafting of the limited liability partnership agreement.',
                'detailed_description' => 'We draft the partnership agreement that governs your limited liability partnership internally — partner contributions, profit-sharing ratios, decision-making rights, and exit terms — before it\'s filed with CAC as part of the LLP registration. The agreement is reviewed with all partners to make sure it reflects what was actually agreed.',
                'price' => 30000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Reflects what partners actually agreed', 'body' => 'Contributions, profit-sharing, and exit terms are drafted from your specifics, then reviewed with every partner before it\'s finalised.'],
                        ['title' => 'Covers decision-making up front', 'body' => 'Voting and decision rights are spelled out clearly, so disagreements later have a document to point to.'],
                        ['title' => 'Feeds straight into registration', 'body' => 'This agreement is what gets filed as part of your LLP registration — no separate drafting step needed later.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do all partners need to be involved in drafting?', 'a' => 'We recommend it — the agreement is reviewed with all partners before filing to make sure it reflects what was actually agreed.'],
                        ['q' => 'Can this be changed after registration?', 'a' => 'Yes, though changes to a filed partnership agreement need to be properly documented and may require a fresh CAC filing depending on what changes.'],
                        ['q' => 'Is this required for LLP registration?', 'a' => 'Yes — CAC requires a partnership agreement as part of the LLP registration filing.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'limited-liability-partnership',
                'name' => 'LLP Registration Filing',
                'description' => 'Filing of LLP registration documents with CAC.',
                'detailed_description' => 'Filing of your LLP\'s registration documents with CAC, built on the partnership agreement and partner particulars already in hand. We track the application to approval and deliver the CAC certificate of registration, so the partnership can begin trading with limited liability protection in place.',
                'price' => 55000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Built on your partnership agreement', 'body' => 'We file using the agreement and partner particulars already in hand, so nothing is duplicated or re-drafted.'],
                        ['title' => 'Tracked to approval', 'body' => 'The application is followed through CAC\'s process, with the certificate of registration delivered once issued.'],
                        ['title' => 'Ready to trade with liability protection', 'body' => 'Once registered, your partnership can begin trading with limited liability protection formally in place.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need a partnership agreement first?', 'a' => 'Yes — if you don\'t have one drafted yet, add LLP Partnership Agreement Drafting first, or we can bundle both.'],
                        ['q' => 'How long does LLP registration take?', 'a' => 'Typical turnaround is 1–2 weeks from when we have your agreement and partner documents, subject to CAC\'s processing.'],
                        ['q' => 'What documents do partners need to provide?', 'a' => 'Valid ID for each partner and their signatures on the registration forms — we\'ll send the full checklist once you order.'],
                    ],
                ],
            ],

            // --- ngo_trustee ---
            [
                'type_slug' => 'incorporated-trustees-ngo',
                'name' => 'NGO Constitution Drafting',
                'description' => 'Drafting of the governing constitution for an incorporated trustee.',
                'detailed_description' => 'Drafting of the governing constitution for your incorporated trustees — objects, trustee powers, membership rules, and dissolution clauses — matched to how the organisation actually intends to operate day to day. This constitution is what CAC reviews when assessing the incorporation application, so getting the objects clause right up front avoids delays later.',
                'price' => 35000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Matched to how you\'ll actually operate', 'body' => 'Objects, trustee powers, and membership rules are drafted around your organisation\'s real day-to-day activities, not boilerplate language.'],
                        ['title' => 'Objects clause done right', 'body' => 'This is the section CAC scrutinises most closely — getting it right up front avoids delays at the incorporation stage.'],
                        ['title' => 'Covers dissolution too', 'body' => 'Dissolution clauses are included so the constitution is complete, not missing a section CAC will flag.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is this required before registration?', 'a' => 'Yes — CAC reviews your constitution as part of assessing the incorporated trustees application.'],
                        ['q' => 'Can I use a generic template instead?', 'a' => 'You can, but a constitution that doesn\'t match your actual activities is a common source of CAC queries and delays — a drafted one avoids that.'],
                        ['q' => 'How long does drafting take?', 'a' => 'Usually a few business days once we understand your organisation\'s objects and how membership and trustee decisions work.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'incorporated-trustees-ngo',
                'name' => 'Incorporated Trustees Registration Filing',
                'description' => 'Filing of NGO/trustee incorporation with CAC.',
                'detailed_description' => 'Filing of your NGO/incorporated trustees application with CAC, including the constitution, trustee particulars, and the newspaper publication CAC requires before approval. We track the application through the statutory objection window to certificate issuance.',
                'price' => 80000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Handles the newspaper publication step', 'body' => 'The statutory newspaper publication CAC requires before approval is arranged as part of this filing, not left for you to sort separately.'],
                        ['title' => 'Tracked through the objection window', 'body' => 'We follow the application through CAC\'s statutory objection period to certificate issuance.'],
                        ['title' => 'One filing covers constitution and trustees', 'body' => 'Your constitution and trustee particulars are submitted together as a complete application.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need a constitution first?', 'a' => 'Yes — if you haven\'t had one drafted, add NGO Constitution Drafting first, or ask us to bundle both.'],
                        ['q' => 'How long does the objection window last?', 'a' => 'CAC\'s statutory objection period is set by regulation; we track it and keep you posted on when your certificate is expected.'],
                        ['q' => 'What if there\'s an objection?', 'a' => 'We\'ll notify you immediately and advise on next steps — objections are uncommon but handled as part of the filing if they arise.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'incorporated-trustees-ngo',
                'name' => 'SCUML Registration',
                'description' => 'Special Control Unit Against Money Laundering registration for NGOs.',
                'detailed_description' => 'Registration with the Special Control Unit Against Money Laundering, a requirement for NGOs and certain designated non-financial businesses before they can open or maintain a corporate bank account. We prepare and submit the application with your incorporation documents and follow up until the SCUML certificate is issued.',
                'price' => 20000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Unlocks your bank account', 'body' => 'SCUML registration is required before your NGO or designated non-financial business can open or maintain a corporate bank account.'],
                        ['title' => 'Filed alongside your incorporation documents', 'body' => 'We submit using the incorporation documents already on file, rather than starting a fresh document trail.'],
                        ['title' => 'Followed up until issued', 'body' => 'We track the application until the SCUML certificate is actually in hand, not just submitted.'],
                    ],
                    'faqs' => [
                        ['q' => 'Who needs SCUML registration?', 'a' => 'NGOs and certain designated non-financial businesses need it before banks will open or maintain a corporate account for them.'],
                        ['q' => 'Do I need this before incorporation?', 'a' => 'No — SCUML registration follows incorporation, since it uses your incorporation documents as part of the application.'],
                        ['q' => 'How long does it take?', 'a' => 'Turnaround depends on the regulator\'s current processing volume; we\'ll keep you updated once your application is submitted.'],
                    ],
                ],
            ],

            // --- trademark ---
            [
                'type_slug' => 'trademark',
                'name' => 'Trademark Search',
                'description' => 'Search of the trademark registry for conflicting marks.',
                'detailed_description' => 'A search of the Trademarks Registry to check whether your proposed mark, or anything confusingly similar, is already registered or pending in your class of goods/services. You get a written search report before you commit to filing, so you know your odds of a clean registration up front.',
                'price' => 15000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Know your odds before you file', 'body' => 'A written search report tells you whether your mark or anything confusingly similar is already registered or pending, before you spend on filing.'],
                        ['title' => 'Checked in your actual class', 'body' => 'The search is run against your specific class of goods or services, not a generic registry-wide check.'],
                        ['title' => 'A document you can keep', 'body' => 'The written report is yours to reference or share with co-founders and investors when deciding whether to proceed.'],
                    ],
                    'faqs' => [
                        ['q' => 'How long does a trademark search take?', 'a' => 'Most search reports come back within a few business days.'],
                        ['q' => 'What if my mark conflicts with an existing one?', 'a' => 'We\'ll flag the conflict in the report so you can adjust your mark or class before committing to a filing.'],
                        ['q' => 'Does a clean search guarantee registration?', 'a' => 'It significantly improves your odds, but the Registry makes the final call during examination — the search reduces risk, it doesn\'t eliminate it.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'trademark',
                'name' => 'Trademark Registration Filing',
                'description' => 'Filing of trademark application with the Trademarks Registry.',
                'detailed_description' => 'Filing of your trademark application with the Trademarks Registry, based on the class(es) of goods or services it covers, followed through publication and to certificate issuance. We handle the paperwork and respond to routine registry queries on your behalf during the process.',
                'price' => 60000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Filed in the right class', 'body' => 'Your application is prepared and filed against the specific class(es) of goods or services your mark actually covers.'],
                        ['title' => 'Followed through publication', 'body' => 'We track the filing through the Registry\'s publication stage to certificate issuance, not just the initial submission.'],
                        ['title' => 'Queries handled for you', 'body' => 'Routine registry queries during the process are responded to on your behalf, so the filing doesn\'t stall waiting on you to notice a notice.'],
                    ],
                    'faqs' => [
                        ['q' => 'Should I search first?', 'a' => 'We recommend it — Trademark Search tells you your odds of a clean registration before you commit to filing.'],
                        ['q' => 'How long does registration take?', 'a' => 'Trademark registration typically takes several months given the Registry\'s publication and opposition process — we\'ll keep you updated at each stage.'],
                        ['q' => 'What happens if someone opposes my mark?', 'a' => 'We\'ll notify you and advise on next steps; opposition is handled as part of the filing process if it arises.'],
                    ],
                ],
            ],

            // --- reservation ---
            [
                'type_slug' => 'name-reservation',
                'name' => 'Name Reservation (60 Days)',
                'description' => 'Reservation of a proposed company/business name for 60 days.',
                'detailed_description' => 'Reservation of a proposed company or business name with CAC for 60 days, locking it in while you finalise the rest of your registration paperwork. Includes a preliminary availability check so you\'re not reserving a name that\'s likely to be rejected.',
                'price' => 10000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Locked in for 60 days', 'body' => 'Once reserved, your proposed name is held in your favour for 60 days while you finalise the rest of your registration.'],
                        ['title' => 'Checked before it\'s reserved', 'body' => 'A preliminary availability check is included, so you\'re not reserving a name that\'s likely to be rejected outright.'],
                        ['title' => 'Works for company or business names', 'body' => 'Covers reservation ahead of either a full company incorporation or a business name registration.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from CAC Name Search & Reservation?', 'a' => 'They cover the same core service — CAC Name Search & Reservation checks two proposed names; this is the standalone 60-day reservation itself.'],
                        ['q' => 'What happens after 60 days if I haven\'t registered?', 'a' => 'The reservation lapses and the name becomes available to others — let us know if you need to renew before it expires.'],
                        ['q' => 'Does reservation register my business?', 'a' => 'No — you still need to complete a separate incorporation or business name filing to actually register.'],
                    ],
                ],
            ],

            // --- tin_vat ---
            [
                'type_slug' => 'tin-vat',
                'name' => 'TIN Registration',
                'description' => 'Tax Identification Number registration with FIRS.',
                'detailed_description' => 'Registration of your business\'s Tax Identification Number with FIRS, the number every registered business needs before it can file taxes, open a corporate bank account, or bid for most contracts. We prepare the application from your incorporation documents and track it through to issuance.',
                'price' => 10000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Required for almost everything next', 'body' => 'You\'ll need your TIN before you can file taxes, open a corporate bank account, or bid for most contracts.'],
                        ['title' => 'Prepared from your incorporation documents', 'body' => 'The application is built directly from your existing incorporation paperwork, so you\'re not gathering new documents from scratch.'],
                        ['title' => 'Tracked to issuance', 'body' => 'We follow the application through FIRS to make sure your TIN is actually issued, not just submitted.'],
                    ],
                    'faqs' => [
                        ['q' => 'When should I register for a TIN?', 'a' => 'As soon as your business is incorporated — most other filings and bank accounts require it.'],
                        ['q' => 'Is TIN registration included with incorporation?', 'a' => 'It\'s obtained as part of Private Ltd Incorporation Filing at no extra cost; this is the standalone service if you already incorporated without it.'],
                        ['q' => 'How long does it take?', 'a' => 'Typically a short turnaround once your incorporation documents are provided, subject to FIRS processing.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'tin-vat',
                'name' => 'VAT Registration',
                'description' => 'Value Added Tax registration with FIRS.',
                'detailed_description' => 'Registration for Value Added Tax with FIRS, required once your business starts supplying VATable goods or services. We handle the application and documentation, and get you set up to charge, remit, and file VAT correctly from day one.',
                'price' => 15000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Set up to charge correctly from day one', 'body' => 'We get your business properly configured to charge, remit, and file VAT rather than figuring it out after the fact.'],
                        ['title' => 'Handled end to end', 'body' => 'Application and documentation are managed for you with FIRS, not just handed over as a checklist.'],
                        ['title' => 'Timed to when you actually need it', 'body' => 'Register once your business starts supplying VATable goods or services, rather than guessing when it applies.'],
                    ],
                    'faqs' => [
                        ['q' => 'When do I need to register for VAT?', 'a' => 'Once your business starts supplying VATable goods or services — we can advise if you\'re unsure whether your business qualifies.'],
                        ['q' => 'Do I need a TIN first?', 'a' => 'Yes, VAT registration builds on your existing TIN — add TIN Registration first if you don\'t already have one.'],
                        ['q' => 'What happens after I\'m registered?', 'a' => 'You\'ll be set up to charge VAT on applicable sales and file returns on schedule — we can advise on ongoing filing support separately.'],
                    ],
                ],
            ],

            // --- branding (original 3) ---
            [
                'type_slug' => 'branding',
                'name' => 'Logo Design',
                'description' => 'Custom logo design with source files.',
                'detailed_description' => 'A custom logo designed around your brand, business name, and the industry you operate in, delivered with source files (vector + raster formats) so it can be resized and reused anywhere — signage, packaging, your website, social profiles. Includes a round of revisions before final sign-off.',
                'price' => 40000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Built around your business', 'body' => 'Your logo is designed around your business name and industry, not pulled from a generic template library.'],
                        ['title' => 'Ready to use anywhere', 'body' => 'Delivered as source files in both vector and raster formats, so it resizes cleanly for signage, packaging, your site, and social profiles.'],
                        ['title' => 'A revision round included', 'body' => 'One round of revisions is included before final sign-off, so you\'re not stuck with the first draft.'],
                    ],
                    'faqs' => [
                        ['q' => 'What files do I receive?', 'a' => 'Both vector (for print and scaling) and raster (for web and social) source files.'],
                        ['q' => 'How many revisions are included?', 'a' => 'One round of revisions is included before final sign-off; further rounds can be discussed if needed.'],
                        ['q' => 'How long does logo design take?', 'a' => 'Typically a week or so from brief to final files, depending on revision rounds.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Brand Identity Guide',
                'description' => 'Colour palette, typography, and usage guidelines document.',
                'detailed_description' => 'A colour palette, typography system, and usage guidelines document that keeps your brand consistent everywhere it appears — website, print materials, social posts, packaging. Built to sit alongside your logo so anyone producing materials for the business (staff, freelancers, agencies) has one reference to follow.',
                'price' => 35000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'One reference for everyone', 'body' => 'Staff, freelancers, and agencies producing materials for your business have a single document to follow instead of guessing.'],
                        ['title' => 'Covers colour, type, and usage', 'body' => 'Palette, typography system, and usage guidelines are documented together, not scattered across separate files.'],
                        ['title' => 'Keeps every touchpoint consistent', 'body' => 'Website, print, social, and packaging all draw from the same guide, so your brand looks like one business everywhere it shows up.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need a logo first?', 'a' => 'Ideally yes — the guide is built to sit alongside your logo; pair this with Logo Design if you don\'t have one yet.'],
                        ['q' => 'Who is this document for?', 'a' => 'Anyone producing materials for your business — internal staff, freelance designers, or agencies you work with.'],
                        ['q' => 'Can it be updated later?', 'a' => 'Yes, though significant brand changes are best treated as a fresh guide rather than a partial edit.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Business Card Design',
                'description' => 'Print-ready business card design, front and back.',
                'detailed_description' => 'Print-ready business card design, front and back, using your logo and brand colours. Delivered as a print file ready to send straight to a printer, plus an editable source file if you need to update details later.',
                'price' => 10000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Print-ready from the start', 'body' => 'Delivered as a print file you can send straight to a printer, no extra formatting needed.'],
                        ['title' => 'Editable for later updates', 'body' => 'You also get an editable source file, so updating a phone number or title later doesn\'t mean starting over.'],
                        ['title' => 'Matches your brand', 'body' => 'Built using your existing logo and brand colours for a consistent look with everything else you use.'],
                    ],
                    'faqs' => [
                        ['q' => 'Front and back both included?', 'a' => 'Yes — the design covers front and back.'],
                        ['q' => 'Do I need a logo first?', 'a' => 'A logo makes for a stronger design; if you don\'t have one, pair this with Logo Design or send us what you have.'],
                        ['q' => 'Can I get this printed through you?', 'a' => 'We deliver print-ready files; printing itself is arranged through your printer of choice using the file we provide.'],
                    ],
                ],
            ],

            // --- virtual_address ---
            [
                'type_slug' => 'virtual-address',
                'name' => 'Virtual Address (Lagos)',
                'description' => 'Registered office address in Lagos for correspondence and CAC filings.',
                'detailed_description' => 'A registered office address in Lagos you can use on CAC filings, letterheads, and correspondence without leasing physical office space. Mail addressed to the location is received on your behalf and made available for collection or forwarding.',
                'price' => 50000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Use it on CAC filings today', 'body' => 'A registered Lagos office address you can list on filings, letterheads, and correspondence without leasing physical space.'],
                        ['title' => 'No office overhead', 'body' => 'Get a credible business address without the cost of renting or furnishing an office.'],
                        ['title' => 'Mail received on your behalf', 'body' => 'Mail addressed to the location is received and made available for collection or forwarding.'],
                    ],
                    'faqs' => [
                        ['q' => 'Can I use this for CAC registration?', 'a' => 'Yes — it\'s a valid registered address for CAC filings, letterheads, and official correspondence.'],
                        ['q' => 'How do I get my mail?', 'a' => 'Mail is received and made available for collection; pair this with Mail Forwarding for monthly delivery to another location.'],
                        ['q' => 'Is this the same as Registered Business Address?', 'a' => 'They serve a similar purpose — this one is scoped specifically to the corporate services catalogue with its own mail-forwarding add-on.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'virtual-address',
                'name' => 'Mail Forwarding',
                'description' => 'Monthly forwarding of physical mail received at the virtual address.',
                'detailed_description' => 'Monthly forwarding of physical mail received at your registered virtual address to a location of your choice, so you never have to visit the address yourself to collect post or regulator correspondence.',
                'price' => 10000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Never visit the address yourself', 'body' => 'Physical mail received at your virtual address is forwarded to a location of your choice every month.'],
                        ['title' => 'Catches regulator correspondence', 'body' => 'Statutory notices and official letters reach you reliably, without depending on someone checking the address in person.'],
                        ['title' => 'Simple monthly rhythm', 'body' => 'Forwarding runs on a predictable monthly schedule rather than ad hoc requests.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need Virtual Address (Lagos) first?', 'a' => 'Yes — this forwards mail received at a virtual address you already have with us.'],
                        ['q' => 'Can forwarding go to any location?', 'a' => 'Yes, to whichever address you specify; let us know if that changes.'],
                        ['q' => 'What if I need mail scanned instead of forwarded?', 'a' => 'See Digital Mailroom Service for scanned, digital delivery instead of physical forwarding.'],
                    ],
                ],
            ],

            // --- digital_marketing (original 3) ---
            [
                'type_slug' => 'digital-marketing',
                'name' => 'SEO Optimization (Monthly)',
                'description' => 'Ongoing on-page and technical SEO improvements.',
                'detailed_description' => 'Ongoing on-page and technical SEO work each month — keyword targeting, metadata, site-speed and crawlability fixes, and content recommendations — aimed at improving where your site ranks for the searches that matter to your business. You get a monthly summary of what changed and what it moved.',
                'price' => 45000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Keeps improving month over month', 'body' => 'Keyword targeting, metadata, and site-speed fixes are worked on continuously, not as a one-off audit.'],
                        ['title' => 'A monthly summary of what moved', 'body' => 'You get a monthly report of what changed and how it affected your rankings, not just a list of tasks completed.'],
                        ['title' => 'Technical and on-page covered', 'body' => 'Both content-side improvements and technical fixes (crawlability, speed) are handled under one service.'],
                    ],
                    'faqs' => [
                        ['q' => 'How soon will I see results?', 'a' => 'SEO is a gradual process — most businesses start seeing measurable movement over a few months of consistent work.'],
                        ['q' => 'Is this different from the standalone SEO service?', 'a' => 'This is the monthly retainer under the original digital marketing catalogue; Search Engine Optimization is the standalone offering — talk to us about which fits your needs.'],
                        ['q' => 'Do you need access to my website?', 'a' => 'Yes, we\'ll need access to make on-page and technical changes — we\'ll confirm exactly what\'s needed once you order.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Social Media Management (Monthly)',
                'description' => 'Content creation and posting across social channels.',
                'detailed_description' => 'Content creation and scheduled posting across your business\'s social channels each month, planned around your services and audience. Includes basic engagement monitoring so posts aren\'t just going out unattended.',
                'price' => 60000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Planned around your business', 'body' => 'Content is planned to your services and audience, not generic filler posts.'],
                        ['title' => 'Engagement monitored', 'body' => 'Basic engagement monitoring is included, so posts aren\'t going out completely unattended.'],
                        ['title' => 'Consistent posting without the effort', 'body' => 'Content creation and scheduled posting are handled for you each month.'],
                    ],
                    'faqs' => [
                        ['q' => 'Which platforms are covered?', 'a' => 'We\'ll agree the specific channels with you based on where your audience actually is.'],
                        ['q' => 'Do I need to approve posts before they go live?', 'a' => 'We can work either way — with or without an approval step — let us know your preference when you order.'],
                        ['q' => 'Is this different from Social Media Marketing?', 'a' => 'This is monthly content creation and posting; Social Media Marketing (under digital-marketing) adds strategy and performance tracking on top.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => '1 Year Free Domain',
                'description' => 'One year of domain registration included as an add-on.',
                'detailed_description' => 'One year of domain name registration included as an add-on to your order, so your business is online under its own name from day one without a separate domain purchase. Renewal after the first year is billed separately at the standard registration rate.',
                'price' => 8000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Online under your own name immediately', 'body' => 'A year of domain registration is bundled straight into your order, so you\'re not left buying it separately afterward.'],
                        ['title' => 'No setup hassle', 'body' => 'Added directly to whatever order it\'s attached to, rather than a separate purchase and checkout.'],
                        ['title' => 'Simple renewal after year one', 'body' => 'You know exactly what happens next — renewal is billed at the standard registration rate once the free year ends.'],
                    ],
                    'faqs' => [
                        ['q' => 'What happens after the first year?', 'a' => 'Renewal is billed separately at the standard domain registration rate.'],
                        ['q' => 'Can I choose any domain extension?', 'a' => 'Availability depends on the extension you want — we\'ll confirm options when you order.'],
                        ['q' => 'Is this a standalone purchase or an add-on?', 'a' => 'It\'s typically added on to another order — ask us how to include it with your current purchase.'],
                    ],
                ],
            ],

            // ═══════════════════════════════════════════════════════════
            // Corporate services catalogue — from service-drop-down.jsx
            // ═══════════════════════════════════════════════════════════

            // --- address ---
            [
                'type_slug' => 'address',
                'name' => 'Virtual Office',
                'description' => null,
                'detailed_description' => 'A fully-serviced virtual office presence — registered address, mail handling, and access to bookable meeting space — giving your business a professional Lagos footprint without the overhead of a physical lease.',
                'price' => 45000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'One package, three needs', 'body' => 'Registered address, mail handling, and bookable meeting space bundled together, instead of ordering each separately.'],
                        ['title' => 'No physical lease', 'body' => 'Get a credible Lagos business presence for filings, invoices, and client meetings without the cost of renting an office.'],
                        ['title' => 'Client-ready when you need it', 'body' => 'Book meeting space only when you actually have a pitch, interview, or client sit-down — you\'re not paying for empty square footage.'],
                    ],
                    'faqs' => [
                        ['q' => 'Can I use this address on my CAC filing?', 'a' => 'Yes — it\'s a valid registered address you can list on CAC filings, invoices, and official correspondence.'],
                        ['q' => 'How is mail handled?', 'a' => 'Incoming mail is received at the address and made available to you; for scanning and digital delivery, pair this with Digital Mailroom Service.'],
                        ['q' => 'Is meeting room access unlimited?', 'a' => 'Meeting space is bookable as needed rather than unlimited — we\'ll confirm current booking terms when you sign up.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'address',
                'name' => 'Registered Business Address',
                'description' => null,
                'detailed_description' => 'A dedicated business address you can list on CAC filings, invoices, and official correspondence, distinct from a shared virtual office package, for businesses that just need a compliant registered address on file.',
                'price' => 35000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'CAC-compliant on day one', 'body' => 'A real, listable address for your CAC registration and official correspondence — no home address exposed on public filings.'],
                        ['title' => 'Just the address, no extras', 'body' => 'Priced for businesses that only need a compliant address on file, without paying for meeting rooms or coworking they won\'t use.'],
                        ['title' => 'Consistent across documents', 'body' => 'Use the same address on invoices, contracts, and CAC filings so your business records stay aligned.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is this the same as a virtual office?', 'a' => 'No — Virtual Office bundles this address with mail handling and meeting room access; this is the address alone.'],
                        ['q' => 'Can I receive mail here?', 'a' => 'This service covers the registered address itself; add Mail Handling or Digital Mailroom Service if you also need physical mail received on your behalf.'],
                        ['q' => 'How quickly can I start using the address?', 'a' => 'Once your order is confirmed, the address is ready to use on your CAC filing and correspondence right away.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'address',
                'name' => 'Digital Mailroom Service',
                'description' => null,
                'detailed_description' => 'Incoming physical mail at your registered address is opened, scanned, and made available to you digitally, so you can review correspondence remotely instead of waiting on physical forwarding.',
                'price' => 15000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Read mail from anywhere', 'body' => 'Scanned copies are made available to you digitally, so you\'re not tied to a physical location to see what\'s arrived.'],
                        ['title' => 'Faster than forwarding', 'body' => 'Digital delivery beats waiting on courier or postal forwarding, especially for time-sensitive notices.'],
                        ['title' => 'Nothing missed', 'body' => 'Every piece of incoming mail at your registered address is opened and logged, so correspondence doesn\'t pile up unseen.'],
                    ],
                    'faqs' => [
                        ['q' => 'How soon after mail arrives is it scanned?', 'a' => 'Mail is typically opened and scanned within one business day of arrival.'],
                        ['q' => 'What happens to the physical copies?', 'a' => 'Originals are held securely; let us know if you\'d like them forwarded or shredded after the digital scan.'],
                        ['q' => 'Does this include a registered address?', 'a' => 'This service is for handling mail at an address you already have with us (e.g. Registered Business Address or Virtual Office) — pair it with one of those if you don\'t yet.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'address',
                'name' => 'Meeting Room',
                'description' => null,
                'detailed_description' => 'On-demand access to a professional meeting room for client pitches, interviews, or team sessions — booked as needed rather than leased long-term, at a Lagos business address.',
                'price' => 20000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Book only when needed', 'body' => 'Pay for meeting space on the days you actually use it instead of leasing a room year-round.'],
                        ['title' => 'Professional setting', 'body' => 'A proper business address to host client pitches, interviews, or team sessions — not your living room over video call.'],
                        ['title' => 'No long-term commitment', 'body' => 'Suited to founders and small teams who need occasional in-person space without a lease.'],
                    ],
                    'faqs' => [
                        ['q' => 'How far in advance do I need to book?', 'a' => 'We recommend booking a few days ahead where possible, though same-day requests are accommodated depending on availability.'],
                        ['q' => 'How many people does the room hold?', 'a' => 'Capacity depends on the specific room booked — let us know your group size when requesting and we\'ll confirm what fits.'],
                        ['q' => 'Is this billed per booking or as a subscription?', 'a' => 'This is booked per use — talk to us if you need recurring access and we can advise on the best arrangement.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'address',
                'name' => 'Mail Handling',
                'description' => null,
                'detailed_description' => 'Basic receipt and holding of physical mail at your registered address for later collection, for businesses that don\'t need scanning or scheduled forwarding.',
                'price' => 8000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Simple and low-cost', 'body' => 'No scanning or forwarding overhead — just secure receipt and holding for businesses that only need mail kept safe until collected.'],
                        ['title' => 'Collect on your own schedule', 'body' => 'Pick up your mail whenever suits you, instead of coordinating scheduled deliveries.'],
                        ['title' => 'Pairs with any address service', 'body' => 'Works alongside Registered Business Address or Virtual Office for a complete, no-frills mail setup.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from Digital Mailroom Service?', 'a' => 'Digital Mailroom Service opens, scans, and delivers mail to you digitally; Mail Handling simply receives and holds physical mail for you to collect.'],
                        ['q' => 'Is there a limit on how long mail is held?', 'a' => 'Mail is held for a reasonable period for collection — reach out if you expect an extended absence and need a longer hold.'],
                        ['q' => 'Can I upgrade to scanning later?', 'a' => 'Yes — you can add Digital Mailroom Service at any point if you decide you want mail scanned and delivered digitally instead.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'address',
                'name' => 'Coworking Spaces',
                'description' => null,
                'detailed_description' => 'Access to shared coworking desk space at a Lagos business location, suited to founders and small teams who need a working address and a place to sit without committing to a private office.',
                'price' => 25000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'A place to actually work', 'body' => 'Shared desk space at a Lagos location, useful when working from home isn\'t practical or you want to be around other people.'],
                        ['title' => 'No private-office commitment', 'body' => 'Access working space without signing a lease or furnishing an office of your own.'],
                        ['title' => 'Good for small teams', 'body' => 'Founders and small teams can work from the same location without needing a dedicated company office yet.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is desk space guaranteed or first-come?', 'a' => 'We\'ll confirm current desk availability and any booking arrangement when you sign up.'],
                        ['q' => 'Does this include internet and power?', 'a' => 'Coworking access includes standard working amenities at the location — ask us for the current specifics for your plan.'],
                        ['q' => 'Can I use this as my registered address too?', 'a' => 'This service is for desk space itself; pair it with Registered Business Address or Virtual Office if you also need an address for CAC filings.'],
                    ],
                ],
            ],

            // --- hr ---
            [
                'type_slug' => 'hr-operations',
                'name' => 'Call Answering Services',
                'description' => null,
                'detailed_description' => 'Business calls are answered on your company\'s behalf during business hours, screened and either handled or routed through to you, so customers reach a professional response even when you can\'t pick up.',
                'price' => 30000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Professional response, every call', 'body' => 'Calls are answered on your company\'s behalf during business hours, so customers get a consistent, professional greeting.'],
                        ['title' => 'Screened before they reach you', 'body' => 'Calls are screened and either handled directly or routed through to you, cutting down on interruptions from calls that don\'t need you personally.'],
                        ['title' => 'Never miss a customer call', 'body' => 'Customers reach a real response even when you\'re unavailable to pick up yourself.'],
                    ],
                    'faqs' => [
                        ['q' => 'What hours are covered?', 'a' => 'Calls are answered during business hours — we\'ll confirm the exact schedule when you sign up.'],
                        ['q' => 'Can calls be routed to different people?', 'a' => 'Yes, routing can be set up based on who should handle which type of call.'],
                        ['q' => 'Do you follow a script?', 'a' => 'We\'ll work with you to set up how calls should be greeted and handled on your company\'s behalf.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Virtual Personal Assistant',
                'description' => null,
                'detailed_description' => 'Remote administrative support for day-to-day tasks — scheduling, correspondence, research, basic bookkeeping admin — handled by a dedicated assistant so founders can focus on the parts of the business only they can do.',
                'price' => 60000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Frees up founder time', 'body' => 'Scheduling, correspondence, and admin work is handled by a dedicated assistant, so you can focus on what only you can do.'],
                        ['title' => 'Covers the day-to-day spread', 'body' => 'Research, basic bookkeeping admin, and correspondence are all handled under one service instead of juggling separate hires.'],
                        ['title' => 'A dedicated assistant, not a rotating pool', 'body' => 'You work with one assistant who gets to know how your business runs.'],
                    ],
                    'faqs' => [
                        ['q' => 'What tasks can the assistant handle?', 'a' => 'Scheduling, correspondence, research, and basic bookkeeping admin — let us know your specific needs when you sign up.'],
                        ['q' => 'How many hours are included?', 'a' => 'We\'ll agree scope and availability with you based on how much support you need.'],
                        ['q' => 'Is this a dedicated assistant?', 'a' => 'Yes — you work with one assistant rather than a rotating pool, so they build familiarity with your business.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Standardized Employment Contract Template',
                'description' => null,
                'detailed_description' => 'An employment contract template drafted to Nigerian labour law, covering the core terms (role, remuneration, probation, termination) every hire needs in writing, ready to adapt to each new employee.',
                'price' => 15000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Drafted to Nigerian labour law', 'body' => 'Covers the core terms — role, remuneration, probation, termination — every hire needs in writing under Nigerian employment law.'],
                        ['title' => 'Reusable for every new hire', 'body' => 'One template adapts to each new employee instead of drafting a fresh contract every time you hire.'],
                        ['title' => 'Reduces disputes later', 'body' => 'Clear terms in writing from day one head off disagreements over role, pay, or termination down the line.'],
                    ],
                    'faqs' => [
                        ['q' => 'Can this be adapted per employee?', 'a' => 'Yes — it\'s designed as a reusable template you adapt for each new hire\'s specific role and terms.'],
                        ['q' => 'Does this cover termination terms?', 'a' => 'Yes, probation and termination terms are included as part of the core contract terms.'],
                        ['q' => 'Is legal review included for each contract I issue?', 'a' => 'This delivers the template itself; ongoing per-contract review would need to be arranged separately.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Employee Handbooks',
                'description' => null,
                'detailed_description' => 'A staff handbook covering your company\'s policies, code of conduct, and standard HR procedures in one document, giving new hires a clear reference and helping standardise how HR issues are handled across the team.',
                'price' => 25000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'One reference for the whole team', 'body' => 'Policies, code of conduct, and standard HR procedures live in one document new hires can actually refer to.'],
                        ['title' => 'Standardises how HR issues get handled', 'body' => 'Having procedures written down helps management apply them consistently across the team.'],
                        ['title' => 'A clear onboarding tool', 'body' => 'New hires get a single document that answers most of their early "how does this work here" questions.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is this customised to my company?', 'a' => 'Yes — it\'s built around your actual policies and procedures, not a generic template.'],
                        ['q' => 'Can I update it as my company grows?', 'a' => 'Yes, the handbook can be revised as your policies change.'],
                        ['q' => 'Does this replace individual employment contracts?', 'a' => 'No — the handbook covers company-wide policy; individual terms still belong in each employee\'s contract.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Non-Disclosure Agreement Template',
                'description' => null,
                'detailed_description' => 'A reusable non-disclosure agreement template for protecting confidential business information when dealing with contractors, partners, or prospective hires, drafted to hold up under Nigerian contract law.',
                'price' => 10000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Protects confidential information', 'body' => 'Covers dealings with contractors, partners, or prospective hires who\'ll be exposed to sensitive business information.'],
                        ['title' => 'Holds up under Nigerian contract law', 'body' => 'Drafted specifically to be enforceable under Nigerian contract law, not a generic international template.'],
                        ['title' => 'Reusable across relationships', 'body' => 'One template adapts to different contractors, partners, or candidates as they come up.'],
                    ],
                    'faqs' => [
                        ['q' => 'Who should I use this with?', 'a' => 'Contractors, partners, or prospective hires who\'ll see confidential business information before formally joining or signing on.'],
                        ['q' => 'Is this a mutual or one-way NDA?', 'a' => 'We\'ll confirm which structure fits your situation when you order — both are common depending on the relationship.'],
                        ['q' => 'How enforceable is this in Nigeria?', 'a' => 'It\'s drafted to hold up under Nigerian contract law specifically, rather than adapted from a foreign template.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Staff Code of Conduct Templates',
                'description' => 'Tailored to Nigerian Labour Law.',
                'detailed_description' => 'Tailored to Nigerian Labour Law. A code-of-conduct document setting expected workplace behaviour, disciplinary procedures, and grounds for action, giving management a documented standard to apply consistently.',
                'price' => 12000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'A documented standard to apply', 'body' => 'Gives management a written reference for expected behaviour, rather than relying on unwritten norms.'],
                        ['title' => 'Tailored to Nigerian labour law', 'body' => 'Disciplinary procedures and grounds for action are set to hold up under Nigerian employment regulations.'],
                        ['title' => 'Applied consistently across the team', 'body' => 'A written standard means the same conduct rules apply to everyone, not case by case.'],
                    ],
                    'faqs' => [
                        ['q' => 'Does this cover disciplinary procedure?', 'a' => 'Yes, disciplinary procedures and grounds for action are included alongside the expected conduct standards.'],
                        ['q' => 'Can this be combined with an employee handbook?', 'a' => 'Yes — many businesses pair this with Employee Handbooks for a complete HR policy set.'],
                        ['q' => 'Is this specific to my industry?', 'a' => 'The core structure is general-purpose; let us know if your industry needs specific conduct clauses added.'],
                    ],
                ],
            ],

            // --- accounting ---
            [
                'type_slug' => 'accounting',
                'name' => 'Monthly Bookkeeping',
                'description' => null,
                'detailed_description' => 'Your business\'s income, expenses, and receipts are recorded and reconciled each month, giving you an accurate, up-to-date set of books ready for tax filing, investor questions, or loan applications whenever they come up.',
                'price' => 40000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Books ready whenever you need them', 'body' => 'Income, expenses, and receipts are recorded and reconciled every month, so you\'re never scrambling before a tax deadline or loan application.'],
                        ['title' => 'Reconciled, not just recorded', 'body' => 'Entries are reconciled against actual transactions, giving you numbers you can trust rather than a raw data dump.'],
                        ['title' => 'Answers investor questions faster', 'body' => 'Accurate, current books mean you can respond to due-diligence or investor questions without a scramble.'],
                    ],
                    'faqs' => [
                        ['q' => 'What do I need to provide each month?', 'a' => 'Your receipts, bank statements, and transaction records — we\'ll confirm the exact format when you sign up.'],
                        ['q' => 'Does this include tax filing?', 'a' => 'This covers bookkeeping itself; talk to us separately about tax filing or Tax Clearance Certificate Processing if you need that too.'],
                        ['q' => 'Can I switch from another bookkeeper mid-year?', 'a' => 'Yes, we can pick up from your existing records — just share what you have so far when you start.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'accounting',
                'name' => 'Ledger Maintenance',
                'description' => null,
                'detailed_description' => 'Ongoing maintenance of your general ledger — postings kept current and reconciled against source documents — so your financial records stay accurate between full bookkeeping cycles.',
                'price' => 20000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Keeps records current between cycles', 'body' => 'Postings stay reconciled against source documents even outside a full monthly bookkeeping cycle.'],
                        ['title' => 'A lighter-weight option', 'body' => 'Suited to businesses that need ongoing ledger accuracy without the full scope of Monthly Bookkeeping.'],
                        ['title' => 'Fewer surprises at reconciliation time', 'body' => 'Regular upkeep means fewer discrepancies to untangle when it\'s time for a full review.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from Monthly Bookkeeping?', 'a' => 'Ledger Maintenance is a lighter, ongoing service focused on keeping postings current; Monthly Bookkeeping is the fuller monthly cycle.'],
                        ['q' => 'Can I upgrade to full bookkeeping later?', 'a' => 'Yes — you can move to Monthly Bookkeeping at any point as your needs grow.'],
                        ['q' => 'What source documents do you need?', 'a' => 'Receipts and transaction records relevant to what\'s being posted — we\'ll confirm specifics when you sign up.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'accounting',
                'name' => 'Payroll & Statutory Deduction',
                'description' => null,
                'detailed_description' => 'Monthly payroll processing including PAYE, pension, and other statutory deductions calculated and remitted on schedule, so staff are paid correctly and the business stays compliant with Nigerian payroll obligations.',
                'price' => 35000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Staff paid correctly, on time', 'body' => 'PAYE, pension, and other statutory deductions are calculated and applied correctly every payroll cycle.'],
                        ['title' => 'Remitted on schedule', 'body' => 'Deductions aren\'t just calculated — they\'re remitted on time, keeping your business compliant.'],
                        ['title' => 'One less compliance risk to track', 'body' => 'Payroll compliance is handled for you instead of being another thing to keep on top of internally.'],
                    ],
                    'faqs' => [
                        ['q' => 'What deductions are included?', 'a' => 'PAYE, pension, and other standard statutory deductions required for Nigerian payroll.'],
                        ['q' => 'How often is payroll run?', 'a' => 'Monthly, in line with standard payroll cycles.'],
                        ['q' => 'What do you need from me to set this up?', 'a' => 'Staff salary details and any existing pension/PAYE registration information — we\'ll send a checklist when you sign up.'],
                    ],
                ],
            ],

            // --- secretarial ---
            [
                'type_slug' => 'corporate-secretarial',
                'name' => 'Corporate Structure Alteration',
                'description' => null,
                'detailed_description' => 'Assistance with changes to your company\'s registered structure — shareholding, share capital, or memorandum amendments — filed correctly with CAC. Scope and cost depend on what\'s changing, so this is assessed and quoted once we understand the alteration you need.',
                // No fixed price: scope (shareholders, share capital,
                // memorandum changes) varies too much per client to quote
                // up front — see the divider comment above.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Filed correctly with CAC', 'body' => 'Changes to shareholding, share capital, or your memorandum are prepared and filed to CAC\'s requirements, not guessed at.'],
                        ['title' => 'Scoped to what you\'re actually changing', 'body' => 'You\'re quoted based on the specific alteration you need, not a flat rate that doesn\'t match the work involved.'],
                        ['title' => 'Assessed before you commit', 'body' => 'We understand the change you need before quoting, so there are no surprise scope additions mid-filing.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Cost depends on what\'s actually changing — shareholding, share capital, or memorandum amendments vary too much per client to quote up front.'],
                        ['q' => 'How do I get a quote?', 'a' => 'Tell us what you need to change and we\'ll assess and quote based on the specific alteration.'],
                        ['q' => 'How long does an alteration take?', 'a' => 'Turnaround depends on the type of change and CAC\'s processing time — we\'ll give you an estimate once scoped.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'corporate-secretarial',
                'name' => 'Corporate Seal',
                'description' => null,
                'detailed_description' => 'A company seal produced to standard specifications for use on formal corporate documents and share certificates where a seal is required or preferred.',
                'price' => 12000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Standard specifications', 'body' => 'Produced to standard specifications for formal corporate documents and share certificates.'],
                        ['title' => 'Ready when a formal document requires it', 'body' => 'Have it on hand for documents where a seal is required or simply preferred for formality.'],
                        ['title' => 'A one-time purchase', 'body' => 'No recurring cost — order it once and keep it for company use going forward.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is a corporate seal legally required?', 'a' => 'Not for every document, but some formal corporate documents and share certificates require or commonly use one.'],
                        ['q' => 'How long does production take?', 'a' => 'Typically a short turnaround once your company details are confirmed.'],
                        ['q' => 'Can I order this alongside incorporation?', 'a' => 'Yes — many clients order it alongside or shortly after Private Ltd Incorporation Filing.'],
                    ],
                ],
            ],

            // --- tax ---
            [
                'type_slug' => 'tax-advisory-regularization',
                'name' => 'Tax Clearance Certificate Processing',
                'description' => null,
                'detailed_description' => 'We prepare and file your application for a Tax Clearance Certificate with FIRS, including regularising any outstanding returns first if needed, and follow the process through to issuance. Cost depends on how much back-filing is required before a certificate can be issued.',
                // No fixed price: cost depends on how many years/returns
                // need regularizing before a certificate can be issued.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Regularises outstanding returns first', 'body' => 'If back-filing is needed before a certificate can be issued, we handle that as part of the process rather than leaving it as a separate problem.'],
                        ['title' => 'Followed through to issuance', 'body' => 'We track your application through FIRS rather than just submitting it and waiting.'],
                        ['title' => 'Priced to the actual work needed', 'body' => 'Cost reflects how much back-filing your business actually needs, not a flat rate that overcharges simple cases or undercharges complex ones.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Cost depends on how many years or returns need regularising before a certificate can be issued — that varies significantly per business.'],
                        ['q' => 'What if I have several years of outstanding filings?', 'a' => 'We\'ll assess what\'s outstanding first and quote for regularising it as part of getting your certificate issued.'],
                        ['q' => 'How long does the whole process take?', 'a' => 'It depends on how much regularisation is needed — we\'ll give you a realistic estimate once we\'ve reviewed your filing history.'],
                    ],
                ],
            ],

            // --- banking ---
            [
                'type_slug' => 'corporate-banking',
                'name' => 'Banking Integration & Onboarding',
                'description' => null,
                'detailed_description' => 'Support getting your newly registered business onboarded with a corporate bank account — preparing the documentation banks require (incorporation certificate, TIN, board resolution) and coordinating with the bank\'s account-opening process.',
                'price' => 20000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Documents prepared to what banks ask for', 'body' => 'Incorporation certificate, TIN, and board resolution are assembled the way banks actually expect to see them.'],
                        ['title' => 'Coordinated with the bank\'s process', 'body' => 'We work alongside the bank\'s own account-opening process rather than leaving you to navigate it alone.'],
                        ['title' => 'Faster path to a working account', 'body' => 'Having documentation ready and coordinated cuts down on back-and-forth delays with the bank.'],
                    ],
                    'faqs' => [
                        ['q' => 'Which documents do I need?', 'a' => 'Typically your incorporation certificate, TIN, and a board resolution — we\'ll confirm the exact list based on the bank you\'re opening with.'],
                        ['q' => 'Can you recommend a bank?', 'a' => 'See Consent-Driven Banking Referrals if you\'d like a warm introduction to one of our banking partners.'],
                        ['q' => 'Do I need to be incorporated first?', 'a' => 'Yes — banks require your incorporation documents as part of account opening.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'corporate-banking',
                'name' => 'Consent-Driven Banking Referrals',
                'description' => null,
                'detailed_description' => 'A free referral to banking partners for corporate account opening, made only with your consent and passed on as a warm introduction — no obligation, no fee.',
                'price' => 0,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'No fee, no obligation', 'body' => 'A free referral, made only with your consent — you\'re never charged and never locked into using the referral.'],
                        ['title' => 'A warm introduction, not a cold form', 'body' => 'You\'re introduced directly to a banking partner rather than left to apply cold.'],
                        ['title' => 'Your consent, your choice', 'body' => 'Nothing is shared with a banking partner without you agreeing to it first.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is this really free?', 'a' => 'Yes — it\'s a free referral made only with your consent, no fee involved.'],
                        ['q' => 'Am I obligated to open an account with the referred bank?', 'a' => 'No, there\'s no obligation — it\'s an introduction, not a commitment.'],
                        ['q' => 'What information is shared with the bank?', 'a' => 'Only what you consent to share as part of the introduction.'],
                    ],
                ],
            ],

            // --- ip ---
            [
                'type_slug' => 'intellectual-property-protection',
                'name' => 'Trademarks & Patents',
                'description' => null,
                'detailed_description' => 'Advisory and filing support across trademark and patent protection, scoped to how many marks or classes are involved and whether patent work is needed. Fees are assessed per case once we understand what you\'re protecting.',
                // No fixed price: fee scales with number of classes/marks
                // and whether patent work is involved — assessed per case.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Covers both trademark and patent work', 'body' => 'Advisory and filing support across both types of protection, rather than needing separate providers.'],
                        ['title' => 'Scoped to what you\'re protecting', 'body' => 'Fees are assessed once we know how many marks or classes are involved, and whether patent work is needed.'],
                        ['title' => 'Assessed per case', 'body' => 'You get a quote matched to your actual IP protection needs, not a one-size catalogue price.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Fees scale with the number of classes or marks involved and whether patent work is needed, so each case is assessed individually.'],
                        ['q' => 'Should I use this or Trademark Registration Filing?', 'a' => 'Trademark Registration Filing covers a single trademark filing; this service is broader and includes patent advisory alongside trademark work.'],
                        ['q' => 'How do I get started?', 'a' => 'Tell us what you\'re looking to protect — trademark, patent, or both — and we\'ll assess and quote from there.'],
                    ],
                ],
            ],

            // --- data ---
            [
                'type_slug' => 'data-protection-governance',
                'name' => 'NDPA Compliance Assistance',
                'description' => null,
                'detailed_description' => 'Support bringing your business into line with the Nigeria Data Protection Act, starting with an audit of what personal data you collect and how it\'s handled, followed by the policies and controls needed to close any gaps found.',
                // No fixed price: scope depends on a data-audit of the
                // client's systems before compliance work can be quoted.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Starts with an audit, not assumptions', 'body' => 'We first audit what personal data you actually collect and how it\'s handled, so compliance work targets real gaps.'],
                        ['title' => 'Closes gaps with real policies', 'body' => 'The policies and controls we put in place are built to close the specific gaps found, not generic boilerplate.'],
                        ['title' => 'Aligned with Nigeria\'s data law', 'body' => 'Compliance work is scoped specifically to the Nigeria Data Protection Act requirements.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Scope depends on a data audit of your systems first — what needs fixing varies too much per business to quote up front.'],
                        ['q' => 'What does the audit involve?', 'a' => 'A review of what personal data you collect, how it\'s stored, and how it\'s handled across your business.'],
                        ['q' => 'Do all businesses need NDPA compliance?', 'a' => 'Most businesses handling personal data have some obligations under the NDPA — we can advise on your specific exposure during the audit.'],
                    ],
                ],
            ],

            // --- export ---
            [
                'type_slug' => 'export-licence',
                'name' => 'NEPC Registration',
                'description' => null,
                'detailed_description' => 'Registration with the Nigerian Export Promotion Council, the baseline requirement for any business intending to export goods from Nigeria. We prepare and file the application and supporting documents through to certificate issuance.',
                'price' => 70000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'The baseline for exporting', 'body' => 'NEPC registration is the starting requirement for any business intending to export goods from Nigeria.'],
                        ['title' => 'Full application handled', 'body' => 'We prepare and file the application and every supporting document it needs.'],
                        ['title' => 'Followed to certificate', 'body' => 'The application is tracked through to certificate issuance rather than left after submission.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need this before I can export?', 'a' => 'Yes — NEPC registration is the baseline requirement for exporting goods from Nigeria.'],
                        ['q' => 'What else do I need for export trade?', 'a' => 'See Exporter Certificate, which is required alongside NEPC registration for businesses engaged in export trade.'],
                        ['q' => 'How long does registration take?', 'a' => 'Turnaround depends on NEPC\'s processing time — we\'ll keep you updated once your application is filed.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'export-licence',
                'name' => 'Exporter Certificate',
                'description' => null,
                'detailed_description' => 'Processing of your Exporter Certificate application, required alongside NEPC registration for businesses engaged in export trade, handled from documentation through to issuance.',
                'price' => 45000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Required alongside NEPC registration', 'body' => 'Covers the certificate export businesses need in addition to their NEPC registration.'],
                        ['title' => 'Documentation handled for you', 'body' => 'We manage the documentation required from start to issuance.'],
                        ['title' => 'Followed through to issuance', 'body' => 'The application is tracked, not just filed and left.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need NEPC Registration first?', 'a' => 'Yes — this certificate is required alongside NEPC registration for businesses engaged in export trade.'],
                        ['q' => 'How long does processing take?', 'a' => 'We\'ll give you a realistic estimate once your NEPC status and documentation are confirmed.'],
                        ['q' => 'What documents do I need?', 'a' => 'We\'ll send a checklist once you order, based on your export business type.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'export-licence',
                'name' => 'NAFDAC Advisory Support',
                'description' => null,
                'detailed_description' => 'Advisory support navigating NAFDAC requirements for regulated products, scoped to your specific product category and how far along you already are in the process — from initial guidance through to submission support.',
                // No fixed price: advisory scope depends on the product
                // category and how far along the client already is.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Scoped to your product category', 'body' => 'Advice is tailored to the specific NAFDAC requirements your product category falls under.'],
                        ['title' => 'Meets you where you are', 'body' => 'Whether you\'re starting from scratch or already partway through the process, support is scoped to how far along you already are.'],
                        ['title' => 'Guidance through to submission', 'body' => 'Covers everything from initial guidance to actual submission support, not just a one-off consultation.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Scope depends on your product category and how far along you already are in the process, so each case is assessed individually.'],
                        ['q' => 'What products need NAFDAC approval?', 'a' => 'Regulated products such as food, drugs, cosmetics, and similar categories — we can advise whether your product qualifies.'],
                        ['q' => 'Can you help if I\'ve already started the process?', 'a' => 'Yes — support is scoped to wherever you currently are, including picking up a partly-completed application.'],
                    ],
                ],
            ],

            // --- free-trade ---
            // None of the four below carry a fixed price: which free
            // trade zone, sector, and capital requirement apply changes
            // both the regulator's fee and the advisory work involved,
            // so each is quoted after the client's specifics are known.
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Eligibility Assessment',
                'description' => null,
                'detailed_description' => 'An assessment of whether your business qualifies for free trade zone status under the relevant zone and sector rules, before any application work begins, so you know your position up front.',
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Know where you stand first', 'body' => 'You find out whether your business qualifies for free trade zone status before any application work begins.'],
                        ['title' => 'Matched to zone and sector rules', 'body' => 'The assessment applies the specific rules for the zone and sector relevant to your business.'],
                        ['title' => 'Avoids wasted application effort', 'body' => 'Knowing your position up front means you don\'t invest in an application that was never going to qualify.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Which free trade zone, sector, and capital requirement apply changes both the regulator\'s fee and the advisory work involved, so it\'s quoted per case.'],
                        ['q' => 'What comes after this assessment?', 'a' => 'If eligible, the next steps are Documentation Support and then Permit Application.'],
                        ['q' => 'What information do you need from me?', 'a' => 'Details of your business activities and the zone/sector you\'re considering — we\'ll confirm specifics when you start.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Documentation Support',
                'description' => null,
                'detailed_description' => 'Preparation of the documentation a free trade zone application requires, gathered and organised to the standard the zone authority expects.',
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Prepared to the zone authority\'s standard', 'body' => 'Documentation is organised the way the specific free trade zone authority expects it.'],
                        ['title' => 'Follows on from eligibility', 'body' => 'Builds directly on your Eligibility Assessment rather than starting the process from zero.'],
                        ['title' => 'Reduces back-and-forth with the authority', 'body' => 'Well-prepared documentation up front means fewer queries once it\'s submitted.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need an eligibility assessment first?', 'a' => 'Yes — this follows on from Eligibility Assessment once your qualification is confirmed.'],
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Documentation scope varies by zone, sector, and capital requirement, so it\'s assessed per case like the other free trade zone services.'],
                        ['q' => 'What comes next?', 'a' => 'Once documentation is ready, the next step is Permit Application.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Permit Application',
                'description' => null,
                'detailed_description' => 'Preparation and filing of your free trade zone operating permit application, following on from eligibility assessment and documentation support.',
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Follows the groundwork already laid', 'body' => 'Builds on your completed eligibility assessment and documentation, rather than starting from scratch.'],
                        ['title' => 'Prepared and filed for you', 'body' => 'The operating permit application itself is handled end to end.'],
                        ['title' => 'One more step toward operating', 'body' => 'Moves you closer to full free trade zone enterprise status.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need Documentation Support first?', 'a' => 'Yes — this follows on from eligibility assessment and documentation support.'],
                        ['q' => 'What comes after the permit is approved?', 'a' => 'See Trade License for the license associated with your free trade zone enterprise status.'],
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Fee and scope depend on your specific zone and sector, assessed the same way as the other free trade zone services.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Trade License',
                'description' => null,
                'detailed_description' => 'Support securing the trade license associated with your free trade zone enterprise status, once eligibility and documentation stages are complete.',
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Completes the free trade zone process', 'body' => 'Secures the license tied to your free trade zone enterprise status, once earlier stages are done.'],
                        ['title' => 'Handled once you\'re ready', 'body' => 'Picked up once eligibility and documentation stages are complete, so it\'s the final step, not a starting point.'],
                        ['title' => 'Support through to a working license', 'body' => 'We help you secure the license itself, not just advise on what\'s needed.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is this the last step in free trade zone setup?', 'a' => 'Yes — it follows eligibility, documentation, and permit application stages.'],
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Like the earlier free trade zone services, fee and scope depend on your zone and sector specifics.'],
                        ['q' => 'What if I haven\'t started the earlier stages?', 'a' => 'Start with Eligibility Assessment — the stages build on each other in order.'],
                    ],
                ],
            ],

            // --- compliance ---
            // Both regulator fees scale with the client's operating
            // scope (fund size for PENCOM, licence category for NUPRC)
            // and are set by the regulator, not a flat catalogue rate.
            [
                'type_slug' => 'compliance-license-regulatory',
                'name' => 'PENCOM License',
                'description' => null,
                'detailed_description' => 'Support with your PENCOM licensing application for pension-related operations, scoped to your fund size and license category — the regulator sets the fee, which we confirm once your application specifics are known.',
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Scoped to your fund and category', 'body' => 'Support is matched to your specific fund size and license category, not a generic license application.'],
                        ['title' => 'Regulator fee confirmed up front', 'body' => 'We confirm the regulator-set fee once your application specifics are known, so there\'s no guesswork.'],
                        ['title' => 'Handled by people who know the process', 'body' => 'Pension-related licensing has its own specific requirements — support is tailored to that process.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'PENCOM sets the fee based on your fund size and license category — it\'s not a flat catalogue rate.'],
                        ['q' => 'Who needs a PENCOM license?', 'a' => 'Businesses involved in pension-related operations under PENCOM\'s regulatory scope.'],
                        ['q' => 'How do I get a quote?', 'a' => 'Share your fund size and intended license category and we\'ll confirm the fee and scope of support.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'compliance-license-regulatory',
                'name' => 'NUPRC Permit',
                'description' => null,
                'detailed_description' => 'Support with your NUPRC permit application for oil and gas sector operations, scoped to your licence category — the regulator sets the fee, which we confirm once your application specifics are known.',
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Scoped to your license category', 'body' => 'Support is matched to your specific licence category within oil and gas sector operations.'],
                        ['title' => 'Regulator fee confirmed up front', 'body' => 'We confirm the regulator-set fee once your application specifics are known, avoiding guesswork.'],
                        ['title' => 'Sector-specific expertise', 'body' => 'Oil and gas regulatory permits have their own process — support is tailored to that.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'NUPRC sets the fee based on your licence category — it\'s not a flat catalogue rate.'],
                        ['q' => 'Who needs an NUPRC permit?', 'a' => 'Businesses operating in the oil and gas sector under NUPRC\'s regulatory scope.'],
                        ['q' => 'How do I get a quote?', 'a' => 'Share your intended license category and we\'ll confirm the fee and scope of support.'],
                    ],
                ],
            ],

            // --- branding (from service-drop-down.jsx — distinct from the
            // original 3 branding services above, kept as separate rows
            // since the copy/wording differs) ---
            [
                'type_slug' => 'branding',
                'name' => 'Professional Logo Design',
                'description' => null,
                'detailed_description' => 'A premium custom logo design package with additional concept rounds and refinement, delivered with full source files for use across every brand touchpoint.',
                'price' => 45000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'More concept rounds than the standard package', 'body' => 'Additional concept rounds and refinement give you more direction options before settling on a final design.'],
                        ['title' => 'Full source files included', 'body' => 'Delivered with everything needed to use the logo across every brand touchpoint.'],
                        ['title' => 'A premium finish', 'body' => 'Built for businesses that want extra polish and refinement over the standard Logo Design package.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from Logo Design?', 'a' => 'This premium package includes additional concept rounds and refinement beyond the standard offering.'],
                        ['q' => 'How many concepts will I see?', 'a' => 'More than the standard package — we\'ll confirm exact rounds when you order.'],
                        ['q' => 'What files do I receive?', 'a' => 'Full source files suitable for every brand touchpoint — print, web, and social.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Letterhead Templates',
                'description' => null,
                'detailed_description' => 'Branded letterhead templates using your logo and brand colours, delivered as print-ready and editable files for official correspondence.',
                'price' => 8000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Consistent official correspondence', 'body' => 'Every letter and official document carries your logo and brand colours consistently.'],
                        ['title' => 'Print-ready and editable', 'body' => 'Delivered in both formats, so you can print immediately or edit details as needed.'],
                        ['title' => 'A quick, low-cost polish', 'body' => 'A small piece that makes official correspondence look considerably more professional.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need a logo first?', 'a' => 'A logo makes for a stronger letterhead; if you don\'t have one, pair this with Logo Design.'],
                        ['q' => 'What format is delivered?', 'a' => 'Both print-ready and editable files.'],
                        ['q' => 'Can I use this with Word or Google Docs?', 'a' => 'We\'ll confirm compatible formats when delivering your files.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Business Development Publication',
                'description' => null,
                'detailed_description' => 'A branded publication — company profile, capability statement, or similar business-development document — designed to present your company professionally to clients, partners, or investors.',
                'price' => 30000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Presents your company properly', 'body' => 'A company profile or capability statement designed to look professional to clients, partners, or investors.'],
                        ['title' => 'Built for business development use', 'body' => 'Suited to pitches, partnership discussions, or investor conversations, not just general marketing.'],
                        ['title' => 'Brand-consistent design', 'body' => 'Designed using your brand assets so it fits with everything else you present.'],
                    ],
                    'faqs' => [
                        ['q' => 'What type of publication is this?', 'a' => 'A company profile, capability statement, or similar business-development document, depending on what you need.'],
                        ['q' => 'Do I need a brand identity guide first?', 'a' => 'It helps but isn\'t required — send us what brand assets you have and we\'ll work with them.'],
                        ['q' => 'Can this be updated as my company grows?', 'a' => 'Yes, though significant changes to your offerings may warrant a refreshed version rather than a small edit.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Business Card Layout',
                'description' => null,
                'detailed_description' => 'Print-ready business card layout using your brand assets, delivered front and back, ready to send to a printer.',
                'price' => 10000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Print-ready front and back', 'body' => 'Delivered ready to send straight to a printer, covering both sides.'],
                        ['title' => 'Uses your existing brand assets', 'body' => 'Built from your logo and brand colours for a consistent look.'],
                        ['title' => 'Quick turnaround', 'body' => 'A focused deliverable that doesn\'t require the scope of a full brand project.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from Business Card Design?', 'a' => 'They cover the same core deliverable — this is the layout offering under the service-drop-down catalogue with its own pricing.'],
                        ['q' => 'Do I need brand assets ready?', 'a' => 'Send us your logo and brand colours if you have them; we can advise if you don\'t yet.'],
                        ['q' => 'Is printing included?', 'a' => 'We deliver print-ready files; printing itself is arranged separately through your printer of choice.'],
                    ],
                ],
            ],

            // --- domain-hosting (split OUT of branding — see
            // ServiceIntakeSchemaOverridesSeeder's docblock. These four
            // rows used to sit under 'branding', which meant every
            // branding package/service defaulted to needing a domain-
            // availability check (ServiceType::DOMAIN_SEARCH_TYPE_SLUGS)
            // even for pure logo/brand-identity work, AND every branding
            // package's intake_questions (Package::getIntakeQuestionsAttribute())
            // pulled logo/color/brand-personality questions onto what was
            // really a domain/hosting/web-dev order. Splitting them into
            // their own type resolves both: 'domain-hosting' now carries
            // the domain-search default instead of 'branding' (see
            // ServiceType::DOMAIN_SEARCH_TYPE_SLUGS), and its own
            // intake_schema (ServiceTypeIntakeSchemaSeeder) asks
            // hosting/domain/site questions instead of logo ones. Two of
            // these are RENAMES of existing rows rather than new
            // services, so their historical price/description context
            // carries over under the new name: ---
            [
                'type_slug' => 'domain-hosting',
                'name' => 'Domain Name Registration',
                'description' => null,
                'detailed_description' => 'Registration of your chosen domain name and extension (.com.ng, .com, .ng, and others). Pricing depends on which extension you register, since costs vary by extension — confirmed once you\'ve picked your domain during checkout.',
                // No fixed price: cost depends on which extension the
                // client registers (.com.ng, .com, .ng, etc. all price
                // differently) — not knowable until that's chosen, so
                // this can't carry one flat catalog figure. See
                // PackageSeeder's PKG-007 entry for how a package that
                // bundles this pins it to one extension's price via a
                // pivot price_override instead.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Your extension of choice', 'body' => 'Register .com.ng, .com, .ng, and other extensions depending on what suits your business.'],
                        ['title' => 'Price confirmed at checkout', 'body' => 'Cost is confirmed once you\'ve picked your domain, so you know exactly what you\'re paying before completing the order.'],
                        ['title' => 'Gets you online under your own name', 'body' => 'The foundation for a professional web presence and business email.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Cost depends on which extension you register — pricing varies by extension and is confirmed once you\'ve chosen yours during checkout.'],
                        ['q' => 'Which extensions are available?', 'a' => '.com.ng, .com, .ng, and others — we\'ll show you what\'s available for your chosen name.'],
                        ['q' => 'Do I need hosting too?', 'a' => 'Domain registration and hosting are separate — see our hosting plans if you also need somewhere to host a site.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'domain-hosting',
                // RENAMED from 'Custom Corporate Website Design' — same
                // row/slug lineage, just moved out of 'branding' and
                // renamed to fit its new type. Still a no-fixed-price
                // custom build, scoped per project.
                'name' => 'Website Development',
                'description' => null,
                'detailed_description' => 'A custom website built around your business — structure, pages, and content planned around what you actually need — rather than a template deploy. Scope and price are assessed once we understand the site you\'re after.',
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Built around what you actually need', 'body' => 'Structure, pages, and content are planned around your business, not deployed from a fixed template.'],
                        ['title' => 'Scoped before you commit', 'body' => 'We assess your requirements and quote based on the actual site you\'re after.'],
                        ['title' => 'A custom build, not a shortcut', 'body' => 'For businesses that need more than a quick template deploy — see Standard Web Hosting if a fixed-price template site is a better fit.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Scope and price are assessed once we understand the structure, pages, and features your site actually needs.'],
                        ['q' => 'How is this different from Standard Web Hosting?', 'a' => 'Standard Web Hosting is a fixed-price, template-based build; this is a custom site planned around your specific requirements.'],
                        ['q' => 'How long does a custom build take?', 'a' => 'Timeline depends on the scope of your site — we\'ll give you an estimate once requirements are confirmed.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'domain-hosting',
                'name' => 'Google Workspace / Microsoft 365 Email Setup',
                'description' => 'info@yourcompany.ng',
                'detailed_description' => 'info@yourcompany.ng. Setup of professional email on your own domain through Google Workspace or Microsoft 365, including mailbox creation and the DNS records needed to get it working, so you stop sending business mail from a free personal address.',
                'price' => 15000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Stop using a free personal address', 'body' => 'Get professional email on your own domain (info@yourcompany.ng) instead of a generic Gmail or Yahoo address.'],
                        ['title' => 'DNS records handled for you', 'body' => 'The DNS setup needed to actually get mailboxes working is configured as part of this service.'],
                        ['title' => 'Choice of provider', 'body' => 'Set up through either Google Workspace or Microsoft 365, whichever suits your business.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need a domain first?', 'a' => 'Yes — see Domain Name Registration if you don\'t already have one on your own name.'],
                        ['q' => 'How many mailboxes are included?', 'a' => 'We\'ll confirm the number of mailboxes and pricing based on your team size when you order.'],
                        ['q' => 'Which provider should I choose?', 'a' => 'Both work well — we can advise based on what tools your team already uses.'],
                    ],
                ],
            ],

            // --- digital-marketing (from service-drop-down.jsx — distinct
            // from the original 3 digital marketing services above) ---
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Social Media Marketing',
                'description' => null,
                'detailed_description' => 'Strategy-led social media marketing across your chosen platforms — content planning, posting, and performance tracking — aimed at building audience and driving results, not just staying active.',
                'price' => 50000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Strategy-led, not just posting', 'body' => 'Content planning, posting, and performance tracking work together toward actual results, not just staying active online.'],
                        ['title' => 'Across your chosen platforms', 'body' => 'Runs on whichever platforms make sense for your business and audience.'],
                        ['title' => 'Performance tracked', 'body' => 'You see what\'s actually working through ongoing performance tracking, not just post counts.'],
                    ],
                    'faqs' => [
                        ['q' => 'Is this different from Social Media Management (Monthly)?', 'a' => 'This is the strategy-led version under the digital-marketing catalogue with performance tracking built in; the other is the original monthly content and posting service.'],
                        ['q' => 'Which platforms are included?', 'a' => 'We\'ll agree platforms with you based on where your audience is.'],
                        ['q' => 'How is performance reported?', 'a' => 'We\'ll share regular performance tracking so you can see what\'s working.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Paid Advertising',
                'description' => null,
                'detailed_description' => 'Management of paid ad campaigns across platforms like Meta and Google, built around your budget and goals. Priced as a management fee on top of your ad spend, which we confirm once your budget is known.',
                // No fixed price: management fee depends on the client's
                // ad spend/budget, which isn't known up front.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Built around your budget and goals', 'body' => 'Campaigns across Meta, Google, and similar platforms are shaped by what you\'re trying to achieve and what you can spend.'],
                        ['title' => 'Management fee, not guesswork', 'body' => 'You pay a clear management fee on top of your ad spend, confirmed once your budget is known.'],
                        ['title' => 'Actively managed, not set-and-forget', 'body' => 'Campaigns are managed on an ongoing basis rather than launched and left running unattended.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'The management fee is a percentage or rate tied to your ad spend, which we confirm once your budget is known.'],
                        ['q' => 'What\'s the difference between this and Search Engine Marketing?', 'a' => 'Paid Advertising covers platforms like Meta and Google display/social ads; Search Engine Marketing focuses specifically on paid search.'],
                        ['q' => 'Do I need a minimum ad budget?', 'a' => 'We\'ll advise on a sensible starting budget for your goals once we understand what you\'re trying to achieve.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Search Engine Marketing',
                'description' => null,
                'detailed_description' => 'Paid search campaign management to get your business showing up for the searches your customers are already making. Priced as a management fee on top of ad spend, confirmed once your budget is known.',
                // No fixed price: same as Paid Advertising above — SEM is
                // paid-search, so it's ad-spend-driven, not flat-rate.
                'price' => null,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Shows up where customers are already searching', 'body' => 'Paid search campaigns put you in front of people actively searching for what you offer.'],
                        ['title' => 'Management fee tied to your spend', 'body' => 'Priced as a fee on top of ad spend, confirmed once your budget is known.'],
                        ['title' => 'Actively managed campaigns', 'body' => 'Campaigns are monitored and adjusted, not launched and left to run on their own.'],
                    ],
                    'faqs' => [
                        ['q' => 'Why isn\'t there a fixed price?', 'a' => 'Like Paid Advertising, the management fee depends on your ad spend, which isn\'t known up front.'],
                        ['q' => 'Is this different from Search Engine Optimization?', 'a' => 'Yes — this is paid search advertising; Search Engine Optimization is organic ranking work with no ad spend involved.'],
                        ['q' => 'What platforms does this cover?', 'a' => 'Primarily search advertising platforms like Google Ads — we\'ll confirm scope when you order.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Search Engine Optimization',
                'description' => null,
                'detailed_description' => 'On-page and technical SEO work aimed at improving your organic search rankings over time — the standalone SEO offering under our digital marketing catalogue, distinct from the monthly retainer service above.',
                'price' => 45000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'On-page and technical work combined', 'body' => 'Covers both content-side improvements and the technical fixes that affect how search engines see your site.'],
                        ['title' => 'Aimed at organic growth', 'body' => 'Focused on improving your rankings over time without relying on ad spend.'],
                        ['title' => 'Standalone from the monthly retainer', 'body' => 'A distinct offering under this catalogue, separate from the SEO Optimization (Monthly) service.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from SEO Optimization (Monthly)?', 'a' => 'This is the standalone SEO offering under the digital-marketing catalogue; SEO Optimization (Monthly) is the original monthly retainer service.'],
                        ['q' => 'How long until I see results?', 'a' => 'SEO takes time — most businesses see measurable movement after a few months of consistent work.'],
                        ['q' => 'Does this include content writing?', 'a' => 'This focuses on on-page and technical optimization; see Content Marketing if you also need new content written.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Email Marketing',
                'description' => null,
                'detailed_description' => 'Email campaign setup and management — list building, template design, and scheduled sends — to keep customers engaged and drive repeat business through your own channel.',
                'price' => 30000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Your own channel, not rented reach', 'body' => 'Builds a direct line to customers through your own email list, rather than depending entirely on social platforms.'],
                        ['title' => 'Scheduled, not sporadic', 'body' => 'Campaigns are scheduled and managed, so sends go out consistently rather than whenever there\'s time.'],
                        ['title' => 'Designed to drive repeat business', 'body' => 'Templates and campaigns are built to keep customers engaged and coming back, not just to announce things.'],
                    ],
                    'faqs' => [
                        ['q' => 'Do I need an existing email list?', 'a' => 'Not necessarily — list building is included as part of this service if you\'re starting from scratch.'],
                        ['q' => 'What\'s included in campaign management?', 'a' => 'List building, template design, and scheduled sends.'],
                        ['q' => 'How often will emails go out?', 'a' => 'We\'ll agree a sending schedule with you based on your business and audience.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Content Marketing',
                'description' => null,
                'detailed_description' => 'Planned content creation (blog posts, articles, or similar) built around your business and audience, aimed at building organic visibility and authority over time.',
                'price' => 40000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Built around your business and audience', 'body' => 'Content is planned specifically for what your customers actually want to know, not generic filler articles.'],
                        ['title' => 'Builds authority over time', 'body' => 'Consistent, planned content helps establish your business as a credible voice in your space.'],
                        ['title' => 'Organic visibility that compounds', 'body' => 'Good content keeps working for you well after it\'s published, unlike a one-off ad.'],
                    ],
                    'faqs' => [
                        ['q' => 'What kind of content is included?', 'a' => 'Blog posts, articles, or similar planned content formats, depending on what fits your business.'],
                        ['q' => 'How often is content published?', 'a' => 'We\'ll agree a publishing schedule with you based on your goals and resources.'],
                        ['q' => 'Does this include SEO work?', 'a' => 'Content is planned with visibility in mind; pair with Search Engine Optimization for dedicated technical and on-page SEO work.'],
                    ],
                ],
            ],

            // --- gap-fill: unification cutover, 2026-07-31 ---
            // Legacy branding_orders.package and digital_marketing_orders.package
            // enum values with no equivalent Service row (see the service-order
            // unification design doc's gap-check). Once BrandingOrder/
            // DigitalMarketingOrder are retired, these are the rows their
            // package = 'full_brand_kit' / 'social_media_kit' / 'full_package'
            // orders map onto. website_setup stays a new Digital Marketing row
            // per instruction — 'Custom Corporate Website Design' under
            // Branding is left as-is, not moved.
            [
                'type_slug' => 'branding',
                'name' => 'Full Brand Kit',
                'description' => 'Logo, brand identity guide, business card, and letterhead as one bundled package.',
                'detailed_description' => 'Logo, brand identity guide, business card, and letterhead as one bundled package — everything a new business needs to look professional and consistent across every touchpoint from day one, at a combined price lower than buying each piece separately.',
                'price' => 150000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Everything to look professional from day one', 'body' => 'Logo, brand identity guide, business card, and letterhead bundled together — the core pieces a new business needs to look put-together.'],
                        ['title' => 'Consistent across every touchpoint', 'body' => 'Because all four pieces are designed together, your brand looks like one business everywhere it shows up.'],
                        ['title' => 'Priced lower than buying separately', 'body' => 'The combined price beats ordering each piece individually.'],
                    ],
                    'faqs' => [
                        ['q' => 'What\'s included?', 'a' => 'Logo, brand identity guide, business card design, and letterhead templates, delivered as one package.'],
                        ['q' => 'Is this cheaper than ordering each piece separately?', 'a' => 'Yes — the bundled price is lower than buying Logo Design, Brand Identity Guide, Business Card Design, and Letterhead Templates individually.'],
                        ['q' => 'How long does the full kit take?', 'a' => 'Turnaround covers all four deliverables together — we\'ll confirm a timeline once you order.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Social Media Kit',
                'description' => 'Branded templates and visual assets for social profiles and posts.',
                'detailed_description' => 'Branded templates and visual assets for your social profiles and posts, giving you a consistent look across channels without designing each post from scratch.',
                'price' => 25000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Consistent look without designing each post', 'body' => 'Branded templates give you a repeatable look across channels, instead of designing every post from scratch.'],
                        ['title' => 'Built for your actual profiles', 'body' => 'Templates and assets are sized and styled for your social channels specifically.'],
                        ['title' => 'Faster day-to-day posting', 'body' => 'Having templates ready speeds up how quickly you can get content out.'],
                    ],
                    'faqs' => [
                        ['q' => 'What does this include?', 'a' => 'Branded templates and visual assets for your social profiles and posts.'],
                        ['q' => 'Do I need a logo first?', 'a' => 'A logo and brand colours make for stronger templates — send us what you have.'],
                        ['q' => 'Does this include ongoing posting?', 'a' => 'This delivers the templates and assets themselves; see Social Media Management (Monthly) if you also want posting handled.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'domain-hosting',
                // RENAMED + MOVED from 'digital-marketing' — see the
                // domain-hosting block above for why. This one keeps its
                // original price/description (a fixed-rate template
                // deploy), just recast as a hosting offering rather than
                // a marketing one, and paired with a hosting-plan/
                // domain-status/mailbox-count intake schema instead of
                // the generic site-goal one it had under digital-
                // marketing (see ServiceIntakeSchemaOverridesSeeder).
                'name' => 'Standard Web Hosting',
                'description' => 'Basic business website setup and launch, distinct from full custom corporate web design.',
                'detailed_description' => 'Basic business website setup and launch, distinct from full custom corporate web design — a fixed-price, template-based build to get a simple business site online quickly.',
                'price' => 60000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Fast, fixed-price launch', 'body' => 'A template-based build to get a simple business site online quickly, without a custom project timeline.'],
                        ['title' => 'Distinct from a full custom build', 'body' => 'Suited to businesses that need a straightforward web presence, not a fully bespoke design — see Website Development for that.'],
                        ['title' => 'One flat price', 'body' => 'No scoping call needed — the price is fixed up front.'],
                    ],
                    'faqs' => [
                        ['q' => 'How is this different from Website Development?', 'a' => 'This is a fixed-price, template-based site; Website Development is a custom build scoped and quoted per project.'],
                        ['q' => 'Does this include a domain?', 'a' => 'Domain registration is separate — see Domain Name Registration if you need one.'],
                        ['q' => 'How long does setup take?', 'a' => 'Being template-based, it\'s typically faster to launch than a custom build — we\'ll confirm a timeline when you order.'],
                    ],
                ],
            ],

            // --- hosting tiers (added alongside 'Standard Web Hosting'
            // above) — that row is one fixed-price SKU with a cosmetic
            // "preferred plan" dropdown that doesn't actually change what
            // the client pays (see its hosting_plan intake question in
            // ServiceIntakeSchemaOverridesSeeder). These three are real,
            // separately-priced hosting packages a client picks directly
            // from the catalog instead. Admin\HostingServiceController::
            // SERVICE_SLUGS
            // recognizes all four — see that constant's doc comment —
            // so buying any one still auto-creates the subscription
            // record admins manage from Hosting Services.
            [
                'type_slug' => 'domain-hosting',
                'name' => 'Basic Hosting',
                'description' => '1 website, 5GB storage, 1 email mailbox — a simple site that just needs to be online.',
                'detailed_description' => '1 website, 5GB storage, 1 email mailbox — a simple, fixed-price hosting plan for a site that just needs to be reliably online, no extras required.',
                'price' => 20000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Simple and reliable', 'body' => '1 website, 5GB storage, and 1 email mailbox — enough for a site that just needs to be online.'],
                        ['title' => 'The lowest-cost tier', 'body' => 'For businesses that don\'t need multiple sites or heavy storage, this keeps hosting costs minimal.'],
                        ['title' => 'Easy to upgrade later', 'body' => 'Move up to Standard Hosting or Business Hosting as your needs grow.'],
                    ],
                    'faqs' => [
                        ['q' => 'What\'s included?', 'a' => '1 website, 5GB storage, and 1 email mailbox.'],
                        ['q' => 'Can I upgrade later?', 'a' => 'Yes — you can move to Standard Hosting or Business Hosting at any point.'],
                        ['q' => 'Does this include SSL?', 'a' => 'Free SSL starts at Standard Hosting; contact us if you need SSL on the basic tier specifically.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'domain-hosting',
                'name' => 'Standard Hosting',
                'description' => 'Up to 3 websites, 20GB storage, 10 email mailboxes, free SSL — for a growing business site.',
                'detailed_description' => 'Up to 3 websites, 20GB storage, 10 email mailboxes, free SSL — suited to a growing business site that needs more room and a proper email setup than the basic tier offers.',
                'price' => 45000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Room to grow', 'body' => 'Up to 3 websites, 20GB storage, and 10 email mailboxes — more headroom than Basic Hosting without jumping to the top tier.'],
                        ['title' => 'Free SSL included', 'body' => 'Your site is secured with SSL at no extra cost.'],
                        ['title' => 'Suited to a growing business site', 'body' => 'A step up from Basic Hosting for businesses that need multiple sites or proper email setup.'],
                    ],
                    'faqs' => [
                        ['q' => 'What\'s included?', 'a' => 'Up to 3 websites, 20GB storage, 10 email mailboxes, and free SSL.'],
                        ['q' => 'How is this different from Basic Hosting?', 'a' => 'More websites, storage, mailboxes, and SSL included as standard — Basic Hosting is a single site with minimal storage.'],
                        ['q' => 'Can I upgrade to Business Hosting later?', 'a' => 'Yes, you can move up at any point as your needs grow.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'domain-hosting',
                'name' => 'Business Hosting',
                'description' => 'Unlimited websites, 50GB storage, unlimited mailboxes, daily backups, priority support.',
                'detailed_description' => 'Unlimited websites, 50GB storage, unlimited mailboxes, daily backups, priority support — the top hosting tier for businesses running multiple sites or that want backup and support guarantees in place.',
                'price' => 90000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'The top hosting tier', 'body' => 'Unlimited websites, 50GB storage, and unlimited mailboxes for businesses running multiple sites or high email volume.'],
                        ['title' => 'Daily backups included', 'body' => 'Your data is backed up daily, giving you a safety net most other tiers don\'t include.'],
                        ['title' => 'Priority support', 'body' => 'Support requests are handled with priority over standard tiers.'],
                    ],
                    'faqs' => [
                        ['q' => 'What\'s included?', 'a' => 'Unlimited websites, 50GB storage, unlimited mailboxes, daily backups, and priority support.'],
                        ['q' => 'Who is this tier for?', 'a' => 'Businesses running multiple sites, or that want backup and support guarantees in place.'],
                        ['q' => 'Is priority support available on lower tiers?', 'a' => 'Priority support is specific to Business Hosting — lower tiers use standard support.'],
                    ],
                ],
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Full Digital Marketing Package',
                'description' => 'SEO, paid ads, and social media management bundled as one monthly package.',
                'detailed_description' => 'SEO, paid ads, and social media management bundled as one monthly package, coordinated together rather than run as separate services, at a combined price lower than buying each individually.',
                'price' => 150000,
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Everything coordinated together', 'body' => 'SEO, paid ads, and social media management run as one coordinated plan, not three separate services pulling in different directions.'],
                        ['title' => 'Lower combined price', 'body' => 'Priced below what buying each service individually would cost.'],
                        ['title' => 'One team managing your whole marketing effort', 'body' => 'A single point of coordination across SEO, ads, and social, so strategy stays consistent.'],
                    ],
                    'faqs' => [
                        ['q' => 'What\'s included?', 'a' => 'SEO, paid advertising, and social media management, bundled as one monthly package.'],
                        ['q' => 'Is this cheaper than buying each service separately?', 'a' => 'Yes — the combined price is lower than ordering SEO, paid ads, and social media management individually.'],
                        ['q' => 'Does the paid ads portion include ad spend?', 'a' => 'This covers our management of the campaigns; ad spend itself is budgeted separately, as with our standalone paid advertising services.'],
                    ],
                ],
            ],
        ];

        // lucide-react icon name per ServiceType slug — resolveIcon() on
        // the frontend (Browse.tsx / New.tsx) falls back to a generic
        // package icon for any name that doesn't match a real export, so
        // an imprecise choice here degrades gracefully rather than
        // breaking anything. Not all of these are double-checked against
        // the installed lucide-react version — worth a quick visual
        // check after seeding.
        $typeIcons = [
            'business-name' => 'Store',
            'private-limited-company' => 'Building2',
            'public-limited-company' => 'Landmark',
            'limited-liability-partnership' => 'Handshake',
            'incorporated-trustees-ngo' => 'HeartHandshake',
            'trademark' => 'Copyright',
            'name-reservation' => 'BookmarkCheck',
            'tin-vat' => 'Receipt',
            'branding' => 'Palette',
            'virtual-address' => 'MapPin',
            'digital-marketing' => 'Megaphone',
            'address' => 'Building',
            'hr-operations' => 'Users',
            'accounting' => 'Calculator',
            'corporate-secretarial' => 'FileStack',
            'tax-advisory-regularization' => 'FileBarChart',
            'corporate-banking' => 'Banknote',
            'intellectual-property-protection' => 'ShieldCheck',
            'data-protection-governance' => 'Lock',
            'export-licence' => 'Ship',
            'free-trade-enterprise' => 'Globe',
            'compliance-license-regulatory' => 'ClipboardCheck',
        ];

        foreach ($services as $index => $service) {
            $row = Service::withTrashed()->updateOrCreate(
                ['slug' => Str::slug($service['name'])],
                [
                    'reference' => 'SVC-' . str_pad((string) ($index + 1), 3, '0', STR_PAD_LEFT),
                    'service_type_id' => $typeIds[$service['type_slug']] ?? null,
                    'name' => $service['name'],
                    'icon' => $service['icon'] ?? ($typeIcons[$service['type_slug']] ?? null),
                    'description' => $service['description'],
                    'detailed_description' => $service['detailed_description'] ?? null,
                    'page_extras' => $service['page_extras'] ?? null,
                    'price' => $service['price'],
                    'is_active' => true,
                    'sort_order' => $index,
                ]
            );

            // Seeder is the source of truth: bring back anything deleted in admin.
            if ($row->trashed()) {
                $row->restore();
            }

            ServiceCatalogueReplaceSeeder::keep($row);
        }
    }
}