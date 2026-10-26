import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
//import emailjs from '@emailjs/browser';

import { dashboard, login, register } from '@/routes';
import ShuffleHero from '@/components/ui/ShuffleHero';
import Header2 from '@/components/ui/header2';
import HeroSection from '@/components/ui/hero';
import StatsCounter from '@/components/ui/stats-counter';
import StatsSection from '@/components/ui/stats-section';
import ContentImgSide from '@/components/ui/content-img-side';
import TextParallaxContent from '@/components/ui/TextParallaxContent';
import BgImg from "../../assets/img/intro-bg.jpg";





import LoanBg from "../../assets/img/loan-bg.jpg";
import SavingsBg from "../../assets/img/savings-bg.jpg";
import RentBg from "../../assets/img/rent-bg.jpg";
import BgVideo from "../../assets/video/reico-promo-video-2.mp4"
import IntroBg from "../../assets/img/intro-bg.jpg";
import ScrollHorizontal from '@/components/ui/scroll-horizontal';
import GalleryScrollHorizontal from '@/components/ui/gallery-scroll-horizontal';
import { DrawCircleText } from '@/components/ui/draw-circle-text';
import { AirplayIcon, ArrowDownCircleIcon, AwardIcon, BookOpenCheckIcon, Building2Icon, CalendarCheck2Icon, CalendarDaysIcon, CheckCircleIcon, ChevronDownCircleIcon, ChevronDownIcon, CloudLightningIcon, CloudSunIcon, ContactRoundIcon, CrosshairIcon, Globe2Icon, GlobeIcon, HouseIcon, LaptopMinimalCheckIcon, LightbulbIcon, MapPinCheckIcon, MedalIcon, RecycleIcon, Share2Icon, SpeakerIcon, TargetIcon, TelescopeIcon, ThumbsUpIcon, TriangleRightIcon, Users2Icon, UsersIcon, UserSquare2Icon } from 'lucide-react';
import Footer from '@/components/ui/footer-2';
import NewsMedia from '@/components/ui/news-media';
import VirtualAddressCTA from '@/components/ui/addressing-cta';
import CtaFeature from '@/components/ui/cta-feature-1';
import WhyFormation from '@/components/ui/why-us-feature';
import BrandingSection from '@/components/ui/branding-section';
import DomainSearchBlock from '@/components/ui/domain-search-block';
import PricingSection from '@/components/ui/pricing-section';
import AboutTeaser from '@/components/ui/about-teaser';
import CtaFooter from '@/components/ui/cta-footer';
import ServiceSection from '@/components/ui/service-section';
import FormationHeader from '@/components/ui/header-3';
import ServicesDropdownPanel from '@/components/ui/service-drop-down';
import ScrollMeter from '@/components/ui/scroll-meter';

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {

    const { auth, sections } = usePage().props as any;
    const s = sections ?? {};

    return (
        <>
            <Head title="Welcome">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
                    rel="stylesheet"
                />
            </Head>
            {/* <Header2 /> */}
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
                {/* <CtaFeature /> */}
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