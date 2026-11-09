import { Head, usePage } from '@inertiajs/react';

import HeroSection from '@/components/ui/hero';
import VirtualAddressCTA from '@/components/ui/addressing-cta';
import WhyFormation from '@/components/ui/why-us-feature';
import BrandingSection from '@/components/ui/branding-section';
import DomainSearchBlock from '@/components/ui/domain-search-block';
import PricingSection from '@/components/ui/pricing-section';
import AboutTeaser from '@/components/ui/about-teaser';
import CtaFooter from '@/components/ui/cta-footer';
import ServiceSection from '@/components/ui/service-section';
import FormationHeader from '@/components/ui/header-3';
import ScrollMeter from '@/components/ui/scroll-meter';

// Only what this page renders is imported. It used to also import ~25 unused
// components, six images and a promo video (and added a second web font via
// <Head>); none of it was rendered, but every unused import is still fetched
// and compiled by the dev server and risks ending up in the landing bundle.
// Fonts are loaded once, in resources/views/app.blade.php.
export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { sections } = usePage().props as any;
    const s = sections ?? {};

    return (
        <>
            <Head title="Welcome" />
            {/* overflow-x-hidden: this codebase's other marketing pages
                (about.tsx, packages.tsx, etc.) all wrap their content in
                this on the page root; welcome.tsx never had one, which
                left it (and only it) exposed to horizontal scroll on
                mobile from any child section's decorative bleed. */}
            <div className="overflow-x-hidden">
                <ScrollMeter containerRef={null} />
                <FormationHeader />
                <HeroSection content={s.hero} />
                <AboutTeaser content={s.about_teaser} />
                <WhyFormation content={s.why_us} />
                <ServiceSection content={s.services_teaser} />
                <VirtualAddressCTA content={s.virtual_address_cta} />
                <BrandingSection content={s.branding_teaser} />
                <DomainSearchBlock content={s.domain_search} />
                <PricingSection content={s.pricing} />
                <CtaFooter />
            </div>
        </>
    );
}
