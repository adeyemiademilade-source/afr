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
import GuestChatWidget from '@/components/guest-chat-widget';

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {

    const { auth } = usePage().props;
    

       
    // const EMAILJS_PUBLIC_KEY = 'Mq_u27xRehK53GdSQ';
    // const EMAILJS_SERVICE_ID = 'service_e9eewfo';
    // const EMAILJS_TEMPLATE_ID = 'template_19ag6kc';

    // (function initEmailJS() {
    //     if (typeof emailjs !== 'undefined') {
    //         emailjs.init({publicKey: EMAILJS_PUBLIC_KEY});
    //     }
    // })();

    // async function sendThankYouEmail(payload: { fullName: string; email: string; phone: string; message: string; timestamp: string }) {
    //     if (typeof emailjs === 'undefined') return;
    //     try { 
    //         await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
    //             name: payload.fullName,
    //             email: payload.email,
    //         }, EMAILJS_PUBLIC_KEY);
    //     } catch (error) {
    //         console.error('EmailJS send error:', error);
    //     }
    // }

    // const SHEETS_URL = 'https://script.google.com/macros/s/AKfycbyQpzo7LiLNVSNuU_BXuAL6P5rNOTBfJREdrSbKdYnS4Mkgu8B50jp5s2K_ZmcQQ6PV/exec';
    
    // async function postToSheets(payload: { fullName: string; email: string; phone: string; message: string; timestamp: string }) {
    //     if (!SHEETS_URL) return;
    //     try {
    //         const response = await fetch(SHEETS_URL, {
    //             method: 'POST',
    //             mode: 'no-cors',
    //             headers: {
    //                 'Content-Type': 'application/json',
    //             },
    //             body: JSON.stringify(payload),
    //         });
    //         if (!response.ok) {
    //             console.error('Failed to submit form data');
    //         }
    //     } catch (error) {
    //         console.error('Error submitting form data:', error);
    //     }
    // }

    // async function submitContactForm(e: React.FormEvent<HTMLFormElement>) {
    //     e.preventDefault();
    //     const form = e.currentTarget as HTMLFormElement;
    //     const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    //     if (btn) {
    //         btn.disabled = true;
    //         btn.innerHTML = 'Submitting...';
    //     }
    //     const payload = {
    //         fullName: (document.getElementById('f_name') as HTMLInputElement | null)?.value ?? '',
    //         email: (document.getElementById('email') as HTMLInputElement | null)?.value ?? '',
    //         phone: (document.getElementById('phone') as HTMLInputElement | null)?.value ?? '',
    //         message: (document.getElementById('message') as HTMLTextAreaElement | null)?.value ?? '',
    //         timestamp: new Date().toISOString(),
    //     };

    //     await postToSheets(payload);
    //     sendThankYouEmail(payload);

    //     document.getElementById('contactForm')?.classList.add('hidden');
    //     document.getElementById('contactFormSuccess')?.classList.remove('hidden');
        
        
    // }


    return (
        <>
            <Head title="Welcome">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
                    rel="stylesheet"
                />
            </Head>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap');
            
                * {
                    font-family: 'Poppins', sans-serif;
                }
            `}</style>
            {/* <Header2 /> */}
            <ScrollMeter containerRef={null} />
            <FormationHeader />            
            <HeroSection />
            <AboutTeaser />
            {/* <CtaFeature /> */}
            <WhyFormation />
            <ServiceSection />
            <VirtualAddressCTA />
            <BrandingSection />
            <DomainSearchBlock />
            <PricingSection />
            <CtaFooter />
            <GuestChatWidget />

        </>
    );
}
