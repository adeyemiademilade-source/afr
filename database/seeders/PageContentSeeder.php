<?php

namespace Database\Seeders;

use App\Models\Page;
use Illuminate\Database\Seeder;

class PageContentSeeder extends Seeder
{
    /**
     * Seeds every marketing page into the pages module, using the content
     * that was hardcoded in each page's .tsx file at the time this was
     * written. List/grid content (FAQs, team members, blog posts, service
     * categories, etc.) was extracted verbatim from those files into the
     * JSON files under database/seeders/page_content/ — see
     * scripts/extract-content.js for how. Hero copy is transcribed by
     * hand from each page's <h1>/intro paragraph.
     *
     * Pages are `updateOrCreate` by slug and sections by [page_id, key],
     * so re-running this seeder is safe — it won't duplicate rows, and
     * any admin edits made afterwards through /admin/pages will be
     * overwritten only for the sections still listed below (a section an
     * admin has since deleted from a page stays deleted; sections aren't
     * force-recreated by slug alone).
     */
    public function run(): void
    {
        $this->seedHome();
        $this->seedAbout();
        $this->seedServices();
        $this->seedPackages();
        $this->seedTeam();
        $this->seedBlog();
        $this->seedFaqs();
        $this->seedContacts();
        $this->seedBusinessRegistration();
        $this->seedDocumentTemplates();
        $this->seedPrivacyPolicy();
        $this->seedTermsOfService();
        $this->seedCookiePolicy();
        $this->seedRefundPolicy();
        $this->seedCareers();
        $this->seedPress();
        $this->seedSiteHeader();
        $this->seedSiteFooter();

        // Login + register copy. Insert-only (doesn't overwrite admin edits).
        \App\Support\AuthPageContent::ensureRows();
    }

    protected function page(string $slug, string $title, string $template, ?string $metaTitle = null, ?string $metaDescription = null): Page
    {
        return Page::updateOrCreate(
            ['slug' => $slug],
            [
                'title' => $title,
                'template' => $template,
                'meta_title' => $metaTitle,
                'meta_description' => $metaDescription,
                'is_published' => true,
            ]
        );
    }

    protected function section(Page $page, string $key, string $type, array $content, int $sortOrder): void
    {
        $page->sections()->updateOrCreate(
            ['key' => $key],
            [
                'type' => $type,
                'content' => $content,
                'sort_order' => $sortOrder,
                'is_active' => true,
            ]
        );
    }

    protected function json(string $filename): array
    {
        $path = __DIR__.'/page_content/'.$filename;

        return json_decode(file_get_contents($path), true);
    }

    protected function seedHome(): void
    {
        $page = $this->page('home', 'Home', 'welcome', 'DAS Formation — Register, Run, and Grow Your Nigerian Business', 'A technology-enabled business services platform for company registration, compliance, virtual address, branding, and digital marketing in Nigeria.');

        // Live package pricing further down the page (PricingSection)
        // stays out of the pages module entirely — it's a fully
        // interactive/live-data block with no copy of its own to edit.
        // DomainSearchBlock's own hosting-plan prices/names likewise stay
        // live (Admin > Services / Packages) — only its surrounding copy
        // is a page section, added below as 'domain_search'.

        $this->section($page, 'hero', 'Hero', [
            'title' => 'Register your business name in Nigeria, the easy way',
            'subtitle' => 'Search CAC records instantly, lock in your name, and let our team handle the registration, from start to certificate.',
            'searchLabel' => 'Check if your business name is available',
            'trustPoints' => [
                'Instant CAC name availability check',
                'We handle all CAC paperwork for you',
                'Lifetime free business support, not just on day one',
            ],
            'rating' => '4.9/5',
            'reviewText' => '2,300+ businesses registered across Nigeria',
            'verifiedBadge' => ['title' => 'CAC Verified', 'subtitle' => 'Accredited agent'],
            'activityBadge' => ['title' => 'Registered this week', 'subtitle' => '147 new businesses'],
            // Left blank so FormationHero.jsx falls back to the bundled
            // ../../../assets/img/right-img.png asset until an admin
            // uploads a real photo through this field (Admin > Website
            // Pages > Home > Hero). isImageKey() in
            // generic-content-editor.tsx matches on "image" in the key
            // name, so this renders as an upload field automatically.
            'heroImage' => '',
        ], 0);

        $this->section($page, 'about_teaser', 'About teaser', [
            'overlayTitle' => 'Who We Are',
            'heading' => 'Nigerian-built, Nigerian-operated — since 2015.',
            'body' => "DAS Formation was founded by lawyers and compliance professionals who saw capable Nigerian entrepreneurs losing momentum to avoidable bureaucratic friction. Nine years later, we've helped over 5,200 businesses get legally registered get, properly addressed, and commercially ready — all in one place.",
            'statCard' => ['value' => '5,200+', 'label' => 'businesses formed'],
            // 'icon' matches a key in about-teaser.jsx's PILL_ICON_MAP
            // (Award, MapPin, Users) — any other value falls back to Users.
            'pills' => $this->json('home_about_teaser_pills.json'),
            'cta' => ['label' => 'Meet the team', 'href' => '/team'],
        ], 1);

        $this->section($page, 'why_us', 'Why choose us', [
            'tagline' => "Nigeria's corporate compliance infrastructure",
            'descriptionParas' => [
                "Formation was established with a singular mandate: to eliminate the institutional friction that has historically prevented Nigerian entrepreneurs from converting ambition into legally constituted enterprises. We operate as a fully accredited Corporate Affairs Commission filing agent, embedding compliance expertise, proprietary technology, and dedicated relationship management into a single, cohesive platform.",
            ],
            // 'icon' matches a key in why-us-feature.jsx's REASON_ICON_MAP
            // (ShieldCheck, Zap, HeadphonesIcon, FileCheck2, Globe2, Lock).
            'reasons' => $this->json('home_why_reasons.json'),
            'trustPartners' => $this->json('home_why_trust_partners.json'),
        ], 2);

        $this->section($page, 'services_teaser', 'Services teaser', [
            'overlayTitle' => 'What we do',
            'heading' => 'Everything your business needs — in one place.',
            // 'icon' matches a key in service-section.jsx's SERVICE_ICON_MAP
            // (FileText, Building2, Gavel, Monitor, Palette, Globe).
            'services' => $this->json('home_services_teaser.json'),
        ], 3);

        $this->section($page, 'virtual_address_cta', 'Virtual address CTA', [
            'eyebrow' => 'Virtual address service',
            'heading' => 'A prestigious Nigerian address — without the office cost',
            'locations' => $this->json('home_address_locations.json'),
            'mailItems' => $this->json('home_address_mail_items.json'),
            'perks' => $this->json('home_address_perks.json'),
            'stats' => $this->json('home_address_stats.json'),
        ], 4);

        $this->section($page, 'branding_teaser', 'Branding teaser', [
            'overlayTitle' => 'Brand & Identity',
            'heading' => 'Your company is registered. Now make it unforgettable.',
            'subtitle' => "A legally constituted enterprise demands a brand presence worthy of its ambitions. Formation's creative studio delivers end-to-end identity systems — from the first mark on paper to a live digital presence.",
            'logoFeatures' => $this->json('home_brand_logo_features.json'),
            'websiteFeatures' => $this->json('home_brand_website_features.json'),
            'brochureFeatures' => $this->json('home_brand_brochure_features.json'),
        ], 5);

        // Surrounding copy for DomainSearchBlock (components/ui/domain-search-block.jsx).
        // The live search itself, the hosting-plan prices/names, and the
        // "Domain & Hosting" bundle card stay driven by the Services /
        // Packages catalog, not this section — see that component's doc
        // comment for the exact split.
        $this->section($page, 'domain_search', 'Domain search CTA', [
            'eyebrow' => 'Domain Availability',
            'heading' => 'Find the perfect domain for your brand',
            'description' => 'Check availability instantly, then take it straight into a domain, hosting, and website bundle — no need to search twice.',
            'browserLabel' => 'Check availability',
            'availableSuffix' => 'is available.',
            'continueNote' => 'Continues straight into the Domain & Hosting bundle — pick your hosting plan and site details next.',
            'unavailableSuffix' => 'is already taken — try another extension or name.',
            'emptyStateNote' => 'Free to check — register it as part of your website package once you find one you like.',
            'bundleBlurb' => 'Domain registration, standard hosting, and website development — one bundle.',
            'hostingPlansLabel' => 'Hosting plans',
            'hostingDisclaimer' => 'Priced separately from the bundle above — its hosting is included in the flat package price.',
            'linkLabel' => 'See all hosting & website services',
            'linkHref' => '/services',
        ], 6);
    }

    protected function seedAbout(): void
    {
        $page = $this->page('about', 'About', 'about', 'About DAS Formation', "DasFormation is a technology-enabled business services platform that helps entrepreneurs, startups, SMEs, corporate organizations, and international investors start, run, and scale their businesses through one integrated digital experience.");

        $this->section($page, 'hero', 'Hero', [
            'eyebrow' => 'About',
            'title' => 'About DAS Formation',
            'paragraphs' => [
                "DasFormation is a technology-enabled business services platform that helps entrepreneurs, startups, SMEs, corporate organizations, and international investors start, run, and scale their businesses through one integrated digital experience.",
                "Our platform brings together trusted business services within a single digital ecosystem, enabling businesses to access professional solutions from incorporation to expansion through one secure dashboard. Whether you're registering your first business, protecting your intellectual property, setting up a virtual office, managing statutory compliance, or building your digital presence, DasFormation provides a seamless and efficient experience supported by experienced professionals and strategic partners.",
            ],
            // 'icon' matches a key in about.tsx's ICON_MAP (Award, Users,
            // Globe2, ShieldCheck, Target, Heart, Lightbulb, User,
            // Handshake) — any other value falls back to Award.
            'stats' => [
                ['icon' => 'Award', 'text' => 'CAC-accredited agent since 2015'],
                ['icon' => 'Users', 'text' => '5,200+ businesses incorporated'],
                ['icon' => 'Globe2', 'text' => 'Pan-Nigeria · 5 city offices'],
            ],
        ], 0);

        // NOTE: no 'leadership' section here — about.tsx doesn't currently
        // render a leadership grid (that was true even before this module
        // existed; LEADERSHIP was unused dead data in the original file
        // too). Seeding a section the page never displays would let an
        // admin edit content that silently has no effect on the live
        // site. The extracted data is still available at
        // database/seeders/page_content/about_leadership.json if/when a
        // leadership section gets built into the page.
        $this->section($page, 'values', 'Values list', $this->json('about_values.json'), 1);

        $this->section($page, 'mission', 'Mission statement', [
            'eyebrow' => 'Our mission',
            'statement' => 'To simplify business formation and business operations by providing entrepreneurs and organizations with fast, reliable, technology-driven access to professional corporate services through one integrated platform.',
        ], 2);

        $this->section($page, 'vision', 'Vision statement', [
            'eyebrow' => 'Our vision',
            'statement' => "To become Africa's leading digital business services marketplace, empowering businesses of every size with the tools, expertise, and partnerships needed to start, operate, and scale successfully.",
        ], 3);

        // 'perks' here is a separate list from Careers' own 'perks'
        // section (seedCareers()) — same starting copy, but each page
        // edits its own independently since one is "why work here"
        // marketing copy and the other is the actual careers page.
        $this->section($page, 'life', 'Life at DAS Formation', [
            'eyebrow' => 'Life at DAS Formation',
            'title' => 'Technology Meets Professional Expertise',
            'paragraphs' => [
                'DasFormation combines intelligent workflow automation with experienced professionals to deliver faster turnaround times without compromising quality.',
                'Our technology streamlines client onboarding, document collection, application tracking, notifications, and service management.',
                'This hybrid approach enables us to provide businesses with efficient, transparent, and dependable service delivery.',
            ],
            'perks' => ['Hybrid working', 'CPD funding', 'Health coverage', 'Annual retreat'],
            'cta_text' => 'View open roles',
            'cta_href' => '/careers',
            'photos' => [
                ['src' => 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80', 'alt' => 'Formation team working together', 'tall' => true],
                ['src' => 'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=600&q=80', 'alt' => 'Formation Lagos office', 'tall' => false],
                ['src' => 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=600&q=80', 'alt' => 'Client advisory meeting', 'tall' => false],
                ['src' => 'https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&w=600&q=80', 'alt' => 'Formation team event', 'tall' => true],
            ],
        ], 4);

        $this->section($page, 'commitment', 'Commitment heading', [
            'eyebrow' => 'Our Commitment',
            'title' => 'Every business deserves access to professional support regardless of its size or stage of growth.',
            'intro' => "That's why we're committed to delivering:",
        ], 5);
    }

    protected function seedServices(): void
    {
        $page = $this->page('services', 'Services', 'services', 'Our Services — DAS Formation', 'Business registration, branding, virtual address, compliance, and digital marketing services for Nigerian businesses.');

        $this->section($page, 'hero', 'Page hero', [
            'eyebrow' => 'All services',
            'title' => 'Everything your business needs to launch, operate, and grow.',
            // {count} is swapped for the live category count client-side
            // (see services.tsx) so this line never goes stale when a
            // category is added or removed from 'categories' below.
            'intro' => 'DAS Formation provides {count} categories of corporate service — from CAC registration and virtual addresses to digital marketing and data protection compliance. Every service is handled by qualified professionals, with transparent pricing and no hidden charges.',
        ], 0);

        $this->section($page, 'categories', 'Service catalog', $this->json('services_categories.json'), 1);

        $this->section($page, 'sidebar_cta', 'Sidebar advisor CTA', [
            'title' => 'Not sure where to start?',
            'text' => 'Speak with an advisor — free, no commitment.',
            'cta_text' => 'Book a call',
            'cta_href' => '/contacts',
        ], 2);
    }

    protected function seedPackages(): void
    {
        $page = $this->page('packages', 'Packages', 'packages', 'Packages & Pricing — DAS Formation', 'Bundled business registration, hosting, and branding packages with transparent pricing.');

        // The package list and add-on services are deliberately NOT a
        // section here — they stay live from the packages/services
        // tables via PackagesPageController, not admin-editable JSON, so
        // pricing can never drift out of sync with the actual catalog.
        $this->section($page, 'hero', 'Hero', [
            'eyebrow' => 'Packages',
            'title' => 'Simple, bundled pricing',
            'subtitle' => 'Everything you need to register, run, and grow your business — bundled into transparent, one-price packages.',
        ], 0);

        $this->section($page, 'packages_heading', 'Package cards section heading', [
            'eyebrow' => 'Choose your package',
            'title' => 'One price. Everything included.',
            'subtitle' => "Every Formation package includes all statutory fees, courier delivery of your documents, and free lifetime customer support — no surprises, no add-ons you didn't agree to.",
        ], 1);

        $this->section($page, 'comparison_heading', 'Feature comparison section heading', [
            'eyebrow' => 'Compare packages',
            'title' => 'Full feature comparison',
            'subtitle' => 'Every included service across all packages — grouped by category.',
        ], 2);

        $this->section($page, 'addons_heading', 'Add-on services section heading', [
            'eyebrow' => 'Services marketplace',
            'title' => 'Need something more?',
            'subtitle' => 'Every business is different. Customise your package by adding any of the services below — our team will build a bespoke quote tailored to your exact needs.',
        ], 3);
    }

    protected function seedTeam(): void
    {
        $page = $this->page('team', 'Team', 'team', 'Our Team — DAS Formation', 'Meet the leadership and specialists behind DAS Formation.');

        $this->section($page, 'hero', 'Page hero', [
            'eyebrow' => 'Meet the team',
            'title' => 'The people behind',
            'title_emphasis' => "Nigeria's leading formation platform.",
            'intro' => "DAS Formation's team of 30+ lawyers, corporate secretaries, technologists, designers, and operations specialists are the reason your business documents arrive on time, every time.",
        ], 0);

        $this->section($page, 'departments', 'Department filter list', $this->json('team_departments.json'), 1);
        $this->section($page, 'team_members', 'Team grid', $this->json('team_members.json'), 2);
    }

    protected function seedBlog(): void
    {
        $page = $this->page('blog', 'Blog', 'blog', 'Blog & Guides — DAS Formation', 'Articles and in-depth guides on business registration, compliance, and growth in Nigeria.');

        $this->section($page, 'hero', 'Page hero', [
            'eyebrow' => 'Blog & Business Guides',
            'title' => 'Practical guides for Nigerian',
            'title_emphasis' => 'business builders.',
            'quick_searches' => ['CAC Registration', 'CAMA 2020', 'Tax Clearance', 'Annual Returns'],
        ], 0);

        $this->section($page, 'categories', 'Category filter list', $this->json('blog_categories.json'), 1);

        // NOTE: no 'articles' or 'guides' sections — both are now
        // managed as real Article rows (Admin > Website Pages > Articles),
        // not page_sections JSON. See PageController::articleOverridesFor,
        // which injects them into this page's `sections` prop at request
        // time under these same two keys, so blog.tsx needed no changes.

        $this->section($page, 'newsletter', 'Newsletter signup block', [
            'eyebrow' => 'Free weekly newsletter',
            'title' => 'CAC updates, compliance guides, and business resources — weekly.',
            'subtext' => 'Join 8,400+ Nigerian entrepreneurs. No spam. Unsubscribe at any time.',
        ], 2);
    }

    protected function seedFaqs(): void
    {
        $page = $this->page('faqs', 'FAQs', 'faqs', 'Frequently Asked Questions — DAS Formation', 'Answers to common questions about business registration, packages, compliance, and more.');

        $this->section($page, 'hero', 'Page hero', [
            'eyebrow' => 'Help Centre',
            'title' => 'Frequently asked',
            'title_emphasis' => 'questions.',
            'intro' => "Answers to the most common questions about business registration, packages, compliance, tax, virtual addresses, and Formation's services.",
            // The other two badges next to this one (question count,
            // category count) are computed live from 'faq_items' /
            // 'categories' below, so only this one needs editing by hand
            // — update it whenever the FAQ content has had a real pass.
            'updated_label' => 'Updated June 2025',
        ], 0);

        $this->section($page, 'categories', 'FAQ category filter list', $this->json('faqs_categories.json'), 1);
        $this->section($page, 'faq_items', 'FAQ list', $this->json('faqs_items.json'), 2);
    }

    protected function seedContacts(): void
    {
        $page = $this->page('contacts', 'Contact', 'contacts', 'Contact Us — DAS Formation', 'Get in touch with DAS Formation — call, WhatsApp, email, or visit one of our offices.');

        $this->section($page, 'hero', 'Hero', [
            'eyebrow' => 'Contact us',
            'title' => 'We are here to help you build.',
            'subtitle' => 'Whether you are ready to register, have a question about our services, or simply want to talk through the right structure for your business — our team is available and ready to assist.',
        ], 0);

        $this->section($page, 'offices', 'Office list', $this->json('contacts_offices.json'), 1);
        $this->section($page, 'channels', 'Contact channel list', $this->json('contacts_channels.json'), 2);
        $this->section($page, 'enquiry_types', 'Enquiry type list', $this->json('contacts_enquiry_types.json'), 3);
        $this->section($page, 'socials', 'Social link list', $this->json('contacts_socials.json'), 4);

        $this->section($page, 'form_heading', 'Contact form heading', [
            'eyebrow' => 'Send us a message',
            'title' => 'Tell us about your business.',
        ], 5);

        $this->section($page, 'offices_heading', 'Offices section heading', [
            'eyebrow' => 'Our offices',
            'title' => 'Find us across Nigeria and Abroad.',
            'subtitle' => 'All offices are open for client meetings — by appointment. Walk-ins are welcome subject to advisor availability.',
        ], 6);

        $this->section($page, 'faq_teaser', 'FAQ teaser heading', [
            'eyebrow' => 'Common questions',
            'title' => 'Before you get in touch',
        ], 7);
    }

    protected function seedBusinessRegistration(): void
    {
        $page = $this->page('business-registration', 'Business Registration', 'business-registration', 'Register Your Business in Nigeria — DAS Formation', 'Register a business name, private limited company, LLP, NGO, or trademark in Nigeria with DAS Formation.');

        $this->section($page, 'hero', 'Hero', [
            'eyebrow' => 'Business Registration',
            'title' => 'Register your business in Nigeria',
        ], 0);

        $this->section($page, 'steps', 'Process steps', $this->json('business_registration_steps.json'), 1);
        $this->section($page, 'compare_rows', 'Entity comparison table', $this->json('business_registration_compare.json'), 2);

        $this->section($page, 'entity_heading', 'Entity type selector heading', [
            'eyebrow' => 'Choose your entity type',
            'title' => 'Which business structure is right for you?',
            'subtitle' => "Select an entity type below to see a full description, what's included, and the registration process.",
        ], 3);

        $this->section($page, 'steps_heading', 'Process steps section heading', [
            'eyebrow' => 'How it works',
            'title' => 'Five steps from search to certificate',
            'subtitle' => "Every Formation engagement follows the same transparent process — no surprises, no delays that weren't caused by the CAC.",
        ], 4);

        $this->section($page, 'compare_heading', 'Comparison table section heading', [
            'eyebrow' => 'Compare structures',
            'title' => 'Key differences at a glance',
            'subtitle' => 'Comparing the four most commonly registered entity types in Nigeria.',
        ], 5);
    }

    protected function seedDocumentTemplates(): void
    {
        $page = $this->page('document-templates', 'Document Templates', 'document-templates', 'Document Templates & Guides — DAS Formation', 'Free document templates and step-by-step guides for Nigerian business owners.');

        // NOTE: no 'categories' section — document-templates.tsx keeps its
        // own local CATEGORIES constant for badge label/color lookups
        // (shared by both the guides and the articles grid below); it's
        // presentation-only, not really page copy, so it wasn't worth
        // moving into the pages module. 'guides' and 'articles' (the
        // document-template kind) are both real Article rows now (Admin >
        // Website Pages > Articles) — see PageController::articleOverridesFor,
        // which injects them into this page's `sections` prop at request
        // time, so document-templates.tsx needed no changes to consume
        // them under these same keys. 'guides' is the same pool blog.tsx
        // draws from — one edit updates both pages.

        $this->section($page, 'guides_heading', 'Guides section heading', [
            'eyebrow' => 'Complete guides',
            'title' => 'Deep-dive reference guides',
            'subtitle' => 'Click any guide to read the full content — no signup required.',
        ], 0);

        $this->section($page, 'articles_heading', 'Articles section heading', [
            'eyebrow' => 'Templates & articles',
            'title' => 'Document guides and templates',
            'subtitle' => 'In-depth articles on the documents, filings, and paperwork every Nigerian business needs.',
        ], 1);

        $this->section($page, 'newsletter', 'Newsletter signup block', [
            'eyebrow' => 'Free weekly newsletter',
            'title' => 'CAC updates, compliance guides, and business resources — weekly.',
            'subtext' => 'Join 8,400+ Nigerian entrepreneurs. No spam. Unsubscribe at any time.',
        ], 2);
    }

    /**
     * Both slugs were already reserved in resources/js/app.tsx's
     * `pageName` list (so they render with no wrapping layout, same as
     * every other marketing page) — this just gives them a route, a
     * Page row, and starting content. Body content lives in a JSON file
     * like the other long list-shaped sections on this page (faq_items,
     * document_templates_articles, etc.); 'meta' stays inline since it's
     * only a handful of small fields, matching how 'hero' is seeded
     * everywhere else in this file.
     */
    protected function seedPrivacyPolicy(): void
    {
        $page = $this->page('privacy-policy', 'Privacy Policy', 'privacy-policy', 'Privacy Policy — DAS Formation', 'How DAS Formation collects, uses, and protects your personal data.');

        $this->section($page, 'meta', 'Legal document meta', [
            'eyebrow' => 'Legal',
            'title' => 'Privacy Policy',
            'effective_date' => 'September 1, 2026',
            'intro' => "This Privacy Policy explains how DAS Formation collects, uses, shares, and protects your personal data when you use our website and platform, in line with the Nigeria Data Protection Act 2023.",
        ], 0);

        $this->section($page, 'body', 'Legal document sections', $this->json('privacy_policy_body.json'), 1);
    }

    protected function seedTermsOfService(): void
    {
        $page = $this->page('terms-of-service', 'Terms of Service', 'terms-of-service', 'Terms of Service — DAS Formation', 'The terms that govern your use of the DAS Formation website and platform.');

        $this->section($page, 'meta', 'Legal document meta', [
            'eyebrow' => 'Legal',
            'title' => 'Terms of Service',
            'effective_date' => 'September 1, 2026',
            'intro' => 'These Terms of Service govern your access to and use of the DAS Formation website and platform. Please read them carefully before placing an order or creating an account.',
        ], 0);

        $this->section($page, 'body', 'Legal document sections', $this->json('terms_of_service_body.json'), 1);
    }

    /**
     * Cookie Policy and Refund Policy — same shape as
     * seedPrivacyPolicy()/seedTermsOfService() above (both slugs are
     * already reserved in resources/js/app.tsx's `pageName` list and
     * both templates are near-identical copies of privacy-policy.tsx,
     * relabeled). Both pages were previously referenced from elsewhere
     * on the site — the Privacy Policy body points to "our Cookie
     * Policy" for cookie detail, the Terms of Service body points to
     * "our Refund Policy" for refund detail, and the footer's legal
     * links list (DEFAULT_LEGAL_LINKS, cta-footer.jsx) already lists
     * both labels — but neither page existed until now, so both links
     * fell back to "#". LEGAL_LINK_HREFS in cta-footer.jsx maps both
     * labels to their routes below.
     */
    protected function seedCookiePolicy(): void
    {
        $page = $this->page('cookie-policy', 'Cookie Policy', 'cookie-policy', 'Cookie Policy — DAS Formation', 'How DAS Formation uses cookies and similar technologies on our website and platform.');

        $this->section($page, 'meta', 'Legal document meta', [
            'eyebrow' => 'Legal',
            'title' => 'Cookie Policy',
            'effective_date' => 'September 1, 2026',
            'intro' => 'This Cookie Policy explains how DAS Formation uses cookies and similar technologies when you visit our website or use our platform, and the choices available to you.',
        ], 0);

        $this->section($page, 'body', 'Legal document sections', $this->json('cookie_policy_body.json'), 1);
    }

    protected function seedRefundPolicy(): void
    {
        $page = $this->page('refund-policy', 'Refund Policy', 'refund-policy', 'Refund Policy — DAS Formation', 'When and how DAS Formation issues refunds for services purchased through our platform.');

        $this->section($page, 'meta', 'Legal document meta', [
            'eyebrow' => 'Legal',
            'title' => 'Refund Policy',
            'effective_date' => 'September 1, 2026',
            'intro' => 'This Refund Policy explains when and how DAS Formation issues refunds for services purchased through our website and platform.',
        ], 0);

        $this->section($page, 'body', 'Legal document sections', $this->json('refund_policy_body.json'), 1);
    }

    /**
     * The footer's "Company" link column (see seedSiteFooter →
     * footer_link_columns.json) has pointed "Careers" at this slug from
     * the start — this just gives the route somewhere real to land.
     */
    protected function seedCareers(): void
    {
        $page = $this->page('careers', 'Careers', 'careers', 'Careers — DAS Formation', 'Open roles at DAS Formation — join the team building Nigeria\'s digital business-registration platform.');

        $this->section($page, 'hero', 'Hero', [
            'eyebrow' => 'Careers',
            'title' => 'Help us build Nigeria\'s business infrastructure',
            'intro' => 'We\'re a small, hybrid team of legal, engineering, and client-advisory professionals working to make company registration and compliance simple for every Nigerian founder. If that sounds like your kind of problem, we\'d like to hear from you.',
        ], 0);

        $this->section($page, 'perks', 'Perk list', [
            'Hybrid working', 'CPD funding', 'Health coverage', 'Annual retreat',
        ], 1);

        $this->section($page, 'open_roles', 'Open role list', $this->json('careers_open_roles.json'), 2);

        $this->section($page, 'how_to_apply', 'How to apply', [
            'text' => 'Don\'t see the right role listed? We\'re always happy to hear from strong candidates in compliance, engineering, and client advisory — send your CV and a short note on what you\'d like to work on.',
            'email' => 'careers@dasformation.ng',
        ], 3);
    }

    /**
     * Same as seedCareers() above — "Press & Media" in the footer's
     * "Company" column has always pointed at /press.
     */
    protected function seedPress(): void
    {
        $page = $this->page('press', 'Press & Media', 'press', 'Press & Media — DAS Formation', 'News, press mentions, and media contact information for DAS Formation.');

        $this->section($page, 'hero', 'Hero', [
            'eyebrow' => 'Press',
            'title' => 'Press & Media',
            'intro' => 'Company news, press mentions, and the right contact for media enquiries about DAS Formation.',
        ], 0);

        $this->section($page, 'press_mentions', 'Press mention list', $this->json('press_mentions.json'), 1);
        $this->section($page, 'press_releases', 'Press release list', $this->json('press_releases.json'), 2);

        $this->section($page, 'media_contact', 'Media contact', [
            'text' => 'For interview requests, company information, or media assets, please reach our communications team directly.',
            'email' => 'press@dasformation.ng',
        ], 3);
    }

    /**
     * Not a routed page — "site-header" is never rendered via the public
     * PageController, since no route in web.php maps to it. Same reasoning
     * as seedSiteFooter() below: header-3.jsx (the utility stripe + nav
     * mega-menu) is identical on every marketing page, so this gives it
     * exactly one editable place (Website Pages > Site Header (Global))
     * instead of nine duplicate copies. Consumed via
     * HandleInertiaRequests::share() as the `header` prop — see
     * header-3.jsx for how it's read.
     */
    protected function seedSiteHeader(): void
    {
        $page = $this->page('site-header', 'Site Header (Global)', 'shared');

        $this->section($page, 'stripe', 'Top utility bar', [
            'phone' => '0207 112 8684',
            'hours' => 'Mon - Fri: 9:00 AM - 6:00 PM GMT',
        ], 0);

        $this->section($page, 'cta', 'Header CTA button', [
            'label' => 'Order a service',
            'mobilePhone' => '0800 123 4567',
        ], 1);

        // 'icon' on each nav sub-item matches a key in header-3.jsx's
        // NAV_ICON_MAP (ShieldCheck, Star, FileText, Building2, Users,
        // Globe2, Palette, Monitor, BookOpen, Phone, MapPin, LayoutGrid,
        // BookMarked, HelpCircle) — any other value falls back to
        // FileText. 'imgSrc' on each top-level item matches a key in
        // NAV_IMAGE_MAP ("LoanImg", "SavingsImg", or "" for none).
        // NOTE: the item with `"slug": "services"` has intentionally
        // empty groups — that dropdown renders live data from the
        // service catalogue (ServicesDropdownPanel), not this list, and
        // is matched by that `slug`, not its `label` — see
        // header-3.jsx's isServicesNav(). Editing its `groups` here has
        // no visible effect, but its `label` can be freely renamed
        // (e.g. "What We Offer") without losing the live dropdown, as
        // long as `slug` stays "services".
        $this->section($page, 'nav_items', 'Nav mega-menu', $this->json('header_nav_items.json'), 2);
    }

    /**
     * Not a routed page — "site-footer" is never rendered via the public
     * PageController, since no route in web.php maps to it. It exists
     * purely as a content container so the CTA strip + <footer>
     * (cta-footer.jsx), which is identical on every marketing page, has
     * exactly one editable place in the admin (Website Pages > Site
     * Footer (Global)) instead of nine duplicate copies. Consumed via
     * HandleInertiaRequests::share() as the `footer` prop on every
     * non-admin request — see cta-footer.jsx for how it's read.
     */
    protected function seedSiteFooter(): void
    {
        $page = $this->page('site-footer', 'Site Footer (Global)', 'shared');

        $this->section($page, 'cta', 'CTA strip', [
            'heading' => 'Ready to register your business?',
            'subtitle' => 'Join over 5,200 Nigerian businesses that chose Formation to handle their registration, address, and branding — so they could focus on building.',
            'primaryButton' => 'Start your registration',
            'secondaryButton' => 'Speak to an advisor',
            'trustBadges' => ['No hidden fees', 'CAC registration in 48 hrs', 'Free lifetime support'],
            'newsletterTitle' => 'Get business tips in your inbox',
            'newsletterSubtitle' => 'CAC updates, compliance reminders, and Nigerian business guides — free, weekly.',
        ], 0);

        $this->section($page, 'brand', 'Brand & contact info', [
            'name' => 'DAS Formation',
            'tagline' => "Nigeria's end-to-end corporate formation platform. CAC-accredited, independently operated since 2015.",
            'phone' => '0800 123 4567',
            'email' => 'hello@dasformation.ng',
            'address' => '14 Bourdillon Road, Abuja, FCT, Nigeria',
            'copyright' => 'Formation Corporate Services Ltd. RC 1234567. All rights reserved.',
            'disclaimer' => 'Formation Corporate Services Ltd is a registered CAC filing agent operating in compliance with the Companies and Allied Matters Act (CAMA) 2020. We are not a law firm and do not provide legal advice. Registration services are subject to CAC approval and processing timelines. All prices are inclusive of applicable VAT.',
        ], 1);

        $this->section($page, 'link_columns', 'Footer navigation columns', $this->json('footer_link_columns.json'), 2);

        // 'icon' matches a key in cta-footer.jsx's SOCIAL_ICON_MAP
        // (Twitter, Linkedin, Facebook, Instagram) — any other value
        // falls back to Twitter.
        $this->section($page, 'socials', 'Social links', $this->json('footer_socials.json'), 3);
        $this->section($page, 'legal_links', 'Legal link labels', $this->json('footer_legal_links.json'), 4);
    }
}