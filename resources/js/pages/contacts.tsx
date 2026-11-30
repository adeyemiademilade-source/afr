import React, { useState } from "react";
import { Head, router, usePage } from "@inertiajs/react";
import { withDefaults } from "@/lib/section-content";
import { motion } from "framer-motion";
import {
  Phone, Mail, MapPin, Clock, Send, ArrowRight,
  MessageCircle, CheckCircle2, ChevronDown,
  Globe2, Linkedin, Twitter, Facebook,
  Instagram, Users, Briefcase, FileText, AlertCircle,
} from "lucide-react";

import ScrollMeter from "@/components/ui/scroll-meter";
import CTAFooter from "@/components/ui/cta-footer";
import Header3 from "@/components/ui/header-3";
import BookCallModal from "@/components/ui/book-call-modal";

// Section content comes from the pages module (see Admin > Website
// Pages > Contact) rather than being hardcoded here. Icons are stored
// as plain strings since JSON can't hold a component reference — this
// maps that string back to the actual icon component.
const ICON_MAP = {
  Phone, MessageCircle, Mail, Briefcase, Users, FileText,
  Twitter, Linkedin, Facebook, Instagram,
};

/* ══════════════════════════════════════════════════════════
   OFFICES — fallback content, used only if this page hasn't
   been seeded/edited in the pages module yet (see
   PageContentSeeder / Admin > Website Pages > Contact).
══════════════════════════════════════════════════════════ */
/* Fallback hero content, used only if this page hasn't been
   seeded/edited in the pages module yet (see PageContentSeeder /
   Admin > Website Pages > Contact). */
const DEFAULT_FAQ_ITEMS: { q: string; a: string }[] = [
  {
    "q": "How quickly will you respond?",
    "a": "All enquiries submitted during business hours (Monday–Friday, 8am–6pm WAT) are responded to within one business hour. After-hours enquiries receive a response at 8am the following working day."
  },
  {
    "q": "Can I book a free consultation before committing?",
    "a": "Yes. Formation offers a free 15-minute advisory call with no commitment and no sales pressure. Use the booking link on this page or simply send us a message requesting a call at a convenient time."
  },
  {
    "q": "I am outside Nigeria — can you still help me?",
    "a": "Yes. Formation assists Nigerian diaspora clients and foreign nationals seeking to incorporate in Nigeria from overseas. Our full registration and advisory service is available remotely with no requirement for in-person attendance."
  },
  {
    "q": "What information should I have ready before contacting you?",
    "a": "For a registration enquiry: your proposed business name (and 1–2 alternatives), your intended business activities, and the names of any co-directors or shareholders. For an advisory enquiry, a brief description of your situation is sufficient to get started."
  },
  {
    "q": "Do I need to visit an office to register?",
    "a": "No. Formation's entire registration process is completed remotely — you submit documents electronically, we handle all CAC filings through our e-filing integration, and your certificate is emailed and then couriered to you. Office visits are entirely optional."
  },
  {
    "q": "How do I check the status of my application?",
    "a": "All Formation clients receive real-time status updates by WhatsApp and email at every stage of their application. You can also check your application status through the Formation client portal, accessible from the confirmation email you receive after ordering."
  }
];

const DEFAULT_STEPS: { num: string; title: string; body: string }[] = [
  {
    "num": "01",
    "title": "We receive your message",
    "body": "Your enquiry lands directly in our advisor queue — not a generic inbox."
  },
  {
    "num": "02",
    "title": "Advisor assignment",
    "body": "A named Formation advisor with expertise in your enquiry type is assigned within 30 minutes."
  },
  {
    "num": "03",
    "title": "Personal response",
    "body": "You receive a personal, substantive response — not a template — within 1 business hour."
  },
  {
    "num": "04",
    "title": "Next steps agreed",
    "body": "If you are ready to proceed, your advisor will send you a payment link and onboarding details."
  }
];

const DEFAULT_FORM_LABELS = {
  firstNameLabel: "First name", firstNamePlaceholder: "Adaeze", firstNameError: "First name is required",
  lastNameLabel: "Last name", lastNamePlaceholder: "Okonkwo", lastNameError: "Last name is required",
  emailLabel: "Email address", emailPlaceholder: "yourname@company.com", emailError: "A valid email address is required",
  phoneLabel: "Phone number", phonePlaceholder: "+234 800 000 0000",
  companyLabel: "Company name (if applicable)", companyPlaceholder: "Your business or company name",
  enquiryLabel: "What can we help you with?", enquiryPlaceholder: "Select an enquiry type…", enquiryError: "Please select an enquiry type",
  messageLabel: "Your message",
  messagePlaceholder: "Tell us about your business, your goals, and how we can help. The more detail you provide, the more useful our first response will be.",
  messageError: "Please provide a message of at least 20 characters",
  consentLead: "I agree to Formation's",
  consentLinkLabel: "Privacy Policy",
  consentTail: "and consent to being contacted by a Formation advisor in response to this enquiry.",
  consentError: "You must agree to our privacy policy to submit",
  submitLabel: "Send message",
  sendingLabel: "Sending…",
  privacyNote: "All information submitted is treated with strict confidentiality in accordance with our Privacy Policy and the Nigeria Data Protection Act 2023.",
};

const DEFAULT_SUCCESS = {
  title: "Message received.",
  bodyLead: "Thank you for reaching out. A Formation advisor will review your enquiry and respond to",
  bodyTail: "within one business hour during working hours (Monday – Friday, 8am – 6pm WAT).",
  servicesLabel: "View our services",
  anotherLabel: "Send another message",
};

const DEFAULT_NEXT = { label: "What happens next" };

const DEFAULT_BOOK_CALL = {
  title: "Prefer to speak first?",
  body: "Book a free 15-minute advisory call with a Formation specialist. No commitment, no sales pressure — just clear, practical answers.",
  buttonLabel: "Book a free call",
};

const DEFAULT_LABELS = { followLabel: "Follow Formation", directionsLabel: "Get directions" };

const DEFAULT_HERO_BUTTONS = {
  callLabel: "Call us", callHref: "tel:+2348001234567",
  whatsappLabel: "WhatsApp", whatsappHref: "https://wa.me/2348001234567",
  emailLabel: "Email", emailHref: "mailto:hello@formation.ng",
};

const DEFAULT_HERO = {
  eyebrow: "Contact us",
  title: "We are here to help you build.",
  subtitle: "Whether you are ready to register, have a question about our services, or simply want to talk through the right structure for your business — our team is available and ready to assist.",
};

const DEFAULT_OFFICES = [
  {
    city: "Abuja",
    flag: "🏛️",
    color: "#34325d",
    address: "Plot 1234, Aguiyi Ironsi Street, Maitama, FCT",
    phone: "+234 9 876 5432",
    email: "info@dasformation.com",
    hours: "Mon – Fri  ·  8:00 am – 6:00 pm WAT",
    mapUrl: "#",
  },
  {
    city: "Wolverhampton",
    flag: "⚓",
    color: "#34325d",
    address: "UK Address",
    phone: "+234 84 321 0000",
    email: "info@dasformation.co.uk",
    hours: "Mon – Fri  ·  8:00 am – 5:00 pm WAT",
    mapUrl: "#",
  },
];

/* ══════════════════════════════════════════════════════════
   CONTACT CHANNELS
══════════════════════════════════════════════════════════ */
const DEFAULT_CHANNELS = [
  {
    icon: Phone,
    color: "#34325d",
    label: "Phone",
    value: "0800 123 4567",
    sub: "Mon – Fri, 8am – 6pm WAT",
    href: "tel:+2348001234567",
    cta: "Call now",
  },
  {
    icon: MessageCircle,
    color: "#34325d",
    label: "WhatsApp",
    value: "+234 800 123 4567",
    sub: "Fastest response channel",
    href: "https://wa.me/2348001234567",
    cta: "Start chat",
  },
  {
    icon: Mail,
    color: "#34325d",
    label: "General enquiries",
    value: "hello@formation.ng",
    sub: "Response within 1 business hour",
    href: "mailto:hello@formation.ng",
    cta: "Send email",
  },
  {
    icon: Briefcase,
    color: "#34325d",
    label: "Business partnerships",
    value: "partners@formation.ng",
    sub: "Referral & reseller enquiries",
    href: "mailto:partners@formation.ng",
    cta: "Send email",
  },
  {
    icon: Users,
    color: "#34325d",
    label: "Careers",
    value: "careers@formation.ng",
    sub: "Job applications & speculative CVs",
    href: "mailto:careers@formation.ng",
    cta: "Send email",
  },
  {
    icon: FileText,
    color: "#34325d",
    label: "Press & media",
    value: "press@formation.ng",
    sub: "Media requests & brand assets",
    href: "mailto:press@formation.ng",
    cta: "Send email",
  },
];

/* ══════════════════════════════════════════════════════════
   ENQUIRY TYPES & SOCIALS
══════════════════════════════════════════════════════════ */
const DEFAULT_ENQUIRY_TYPES = [
  "Business name registration",
  "Private limited company incorporation",
  "NGO / Incorporated Trustee registration",
  "Virtual office & registered address",
  "Logo & brand identity",
  "Business website design",
  "Tax & compliance advisory",
  "Trademark registration",
  "Payroll & bookkeeping",
  "Digital marketing",
  "Partnership / referral",
  "General enquiry",
];

const DEFAULT_SOCIALS = [
  { icon: Twitter,   label: "X (Twitter)", href: "#", color: "#34325d" },
  { icon: Linkedin,  label: "LinkedIn",    href: "#", color: "#34325d" },
  { icon: Facebook,  label: "Facebook",    href: "#", color: "#34325d" },
  { icon: Instagram, label: "Instagram",   href: "#", color: "#34325d" },
];

/* ══════════════════════════════════════════════════════════
   ANIMATION VARIANTS
══════════════════════════════════════════════════════════ */
const fadeInUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } 
  }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05
    }
  }
};

/* ══════════════════════════════════════════════════════════
   FORM FIELD COMPONENTS
══════════════════════════════════════════════════════════ */
function Field({ label, required, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-semibold text-[#0A1F1C]">
        <span>{label}</span> {required && <span className="text-[#B3401F]">*</span>}
      </label>
      {children}
      {error && (
        <p className="flex items-center gap-1 text-[12px] text-[#B3401F]">
          <AlertCircle size={11} /> {error}
        </p>
      )}
    </div>
  );
}

function Input({ className = "", ...props }) {
  return (
    <input
      className={`w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-3 text-[14px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/30 outline-none transition focus:border-[#373461] focus:ring-3 focus:ring-[#373461]/12 ${className}`}
      {...props}
    />
  );
}

function Textarea({ className = "", ...props }) {
  return (
    <textarea
      className={`w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-3 text-[14px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/30 outline-none transition focus:border-[#373461] focus:ring-3 focus:ring-[#373461]/12 resize-none ${className}`}
      {...props}
    />
  );
}

function Select({ className = "", children, ...props }) {
  return (
    <div className="relative w-full">
      <select
        className={`w-full appearance-none rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-3 pr-10 text-[14px] text-[#0A1F1C] outline-none transition focus:border-[#373461] focus:ring-3 focus:ring-[#373461]/12 cursor-pointer ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/35" />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function ContactPage() {
  const { sections } = usePage().props as any;
  const [bookCallOpen, setBookCallOpen] = useState(false);

  const HERO = sections?.hero?.title ? sections.hero : DEFAULT_HERO;
  const OFFICES = sections?.offices?.length ? sections.offices : DEFAULT_OFFICES;
  const CHANNELS = sections?.channels?.length
    ? sections.channels.map((c) => ({ ...c, icon: ICON_MAP[c.icon] || Mail }))
    : DEFAULT_CHANNELS;
  const ENQUIRY_TYPES = sections?.enquiry_types?.length ? sections.enquiry_types : DEFAULT_ENQUIRY_TYPES;
  const SOCIALS = sections?.socials?.length
    ? sections.socials.map((s) => ({ ...s, icon: ICON_MAP[s.icon] || Globe2 }))
    : DEFAULT_SOCIALS;

  const DEFAULT_FORM_HEADING = { eyebrow: 'Send us a message', title: 'Tell us about your business.' };
  const FORM_HEADING = sections?.form_heading?.title ? sections.form_heading : DEFAULT_FORM_HEADING;

  const DEFAULT_OFFICES_HEADING = {
    eyebrow: 'Our offices',
    title: 'Find us across Nigeria and Abroad.',
    subtitle: 'All offices are open for client meetings — by appointment. Walk-ins are welcome subject to advisor availability.',
  };
  const OFFICES_HEADING = sections?.offices_heading?.title ? sections.offices_heading : DEFAULT_OFFICES_HEADING;

  const FL = withDefaults(DEFAULT_FORM_LABELS, sections?.form_labels);
  const SUCCESS = withDefaults(DEFAULT_SUCCESS, sections?.success);
  const NEXT = withDefaults(DEFAULT_NEXT, sections?.what_happens_next);
  const NEXT_STEPS = sections?.what_happens_next?.steps?.length ? sections.what_happens_next.steps : DEFAULT_STEPS;
  const BOOK_CALL = withDefaults(DEFAULT_BOOK_CALL, sections?.book_call);
  const LABELS = withDefaults(DEFAULT_LABELS, sections?.labels);
  const HERO_BUTTONS = withDefaults(DEFAULT_HERO_BUTTONS, sections?.hero);
  const FAQ_ITEMS = sections?.faq_teaser?.items?.length ? sections.faq_teaser.items : DEFAULT_FAQ_ITEMS;
  const DEFAULT_FAQ_TEASER = { eyebrow: 'Common questions', title: 'Before you get in touch' };
  const FAQ_TEASER = sections?.faq_teaser?.title ? sections.faq_teaser : DEFAULT_FAQ_TEASER;

  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    company: "", enquiryType: "", message: "", consent: false,
  });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: "" }));
  }

  function validate() {
    const e = {};
    if (!form.firstName.trim()) e.firstName = FL.firstNameError;
    if (!form.lastName.trim())  e.lastName  = FL.lastNameError;
    if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email)) e.email = FL.emailError;
    if (!form.enquiryType) e.enquiryType = FL.enquiryError;
    if (!form.message.trim() || form.message.trim().length < 20)
      e.message = FL.messageError;
    if (!form.consent) e.consent = FL.consentError;
    return e;
  }

  function handleSubmit(e) {
    e.preventDefault();
    const e2 = validate();
    if (Object.keys(e2).length > 0) { setErrors(e2); return; }
    setSubmitting(true);

    router.post(
      "/business-enquiries",
      {
        first_name: form.firstName,
        last_name: form.lastName,
        email: form.email,
        phone: form.phone || undefined,
        company: form.company || undefined,
        enquiry_type: form.enquiryType,
        message: form.message,
        consent: form.consent,
      },
      {
        preserveScroll: true,
        onSuccess: () => setSubmitted(true),
        onError: (errs) => setErrors(errs as Record<string, string>),
        onFinish: () => setSubmitting(false),
      }
    );
  }

  return (
    <>
      <Head title="Contact Us - DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
          rel="stylesheet"
        />
      </Head>
      <div className="font-sans antialiased bg-white overflow-x-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════════════════════════════
            HERO
        ════════════════════════════ */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#18172b] to-[#0b0924]">        
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeInUp}
              className="max-w-3xl"
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="h-px w-6 sm:w-8 bg-gray-400" />
                <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-gray-400">{HERO.eyebrow}</span>
              </div>
              <h1 className="font-serif text-[1.75rem] sm:text-5xl lg:text-[3.5rem] leading-[1.1] tracking-tight text-white font-bold sm:font-normal">
                {HERO.title}
              </h1>
              <p className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-[17px] leading-relaxed text-white/60">
                {HERO.subtitle}
              </p>

              {/* Quick channels */}
              <div className="mt-6 sm:mt-8 flex flex-wrap gap-3">
                <a href={HERO_BUTTONS.callHref}
                  className="flex items-center gap-2 rounded-full bg-blue-500 px-5 py-2.5 text-xs sm:text-[14px] font-semibold text-white hover:bg-blue-600 transition-colors">
                  <Phone size={14} /> {HERO_BUTTONS.callLabel}
                </a>
                <a href={HERO_BUTTONS.whatsappHref}
                  className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-xs sm:text-[14px] font-medium text-white hover:bg-white/10 transition-colors">
                  <MessageCircle size={14} /> {HERO_BUTTONS.whatsappLabel}
                </a>
                <a href={HERO_BUTTONS.emailHref}
                  className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-xs sm:text-[14px] font-medium text-white hover:bg-white/10 transition-colors">
                  <Mail size={14} /> {HERO_BUTTONS.emailLabel}
                </a>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ════════════════════════════
            CONTACT CHANNELS STRIP
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-14 lg:px-10 lg:py-16">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={fadeInUp}
            className="flex items-center gap-2 mb-6"
          >
            <span className="h-px w-6 sm:w-8 bg-gray-300" />
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-gray-400">Get in touch</span>
          </motion.div>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={staggerContainer}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {CHANNELS.map((ch) => {
              const Icon = ch.icon;
              return (
                <motion.a 
                  key={ch.label} 
                  variants={fadeInUp}
                  href={ch.href}
                  className="group flex items-start gap-4 rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-[#0A1F1C]/14"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors"
                    style={{ background: ch.color + "12" }}>
                    <Icon size={20} style={{ color: ch.color }} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">{ch.label}</p>
                    <p className="mt-0.5 truncate font-semibold text-[#0A1F1C] text-sm sm:text-base">{ch.value}</p>
                    <p className="mt-0.5 text-xs text-[#0A1F1C]/45">{ch.sub}</p>
                    <span className="mt-2 flex items-center gap-1 text-xs font-semibold transition-all group-hover:gap-1.5"
                      style={{ color: ch.color }}>
                      {ch.cta} <ArrowRight size={11} />
                    </span>
                  </div>
                </motion.a>
              );
            })}
          </motion.div>
        </section>

        {/* ════════════════════════════
            CONTACT FORM + SIDEBAR
        ════════════════════════════ */}
        <section className="bg-gray-50">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
            <div className="grid grid-cols-1 gap-8 lg:gap-12 lg:grid-cols-[1fr_380px] items-start">

              {/* ── FORM ── */}
              <motion.div 
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-50px" }}
                variants={fadeInUp}
                className="bg-white shadow-lg shadow-[#0A1F1C]/5 border border-[#0A1F1C]/6 rounded-3xl p-5 sm:p-8 md:p-10"
              >
                <div className="flex items-center gap-2 mb-4">
                  <span className="h-px w-6 sm:w-8 bg-[#34325d]/50" />
                  <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-[#34325d]/50">{FORM_HEADING.eyebrow}</span>
                </div>
                <h2 className="mb-6 sm:mb-8 font-serif text-2xl sm:text-3xl md:text-4xl text-[#34325d] font-bold sm:font-semibold">
                  {FORM_HEADING.title}
                </h2>

                {submitted ? (
                  /* ── Success state ── */
                  <div className="flex flex-col items-center rounded-2xl border border-gray-100 bg-gray-50/50 px-6 py-12 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#373461]/15 mb-4">
                      <CheckCircle2 size={32} className="text-[#373461]" />
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-[#34325d]">{SUCCESS.title}</h3>
                    <p className="mt-3 max-w-md text-xs sm:text-[15px] leading-relaxed text-[#34325d]/70">
                      {SUCCESS.bodyLead}{" "}
                      <span className="font-semibold text-[#34325d]">{form.email}</span>{" "}
                      {SUCCESS.bodyTail}
                    </p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                      <a href="#" className="flex items-center gap-2 rounded-full bg-[#34325d] px-6 py-3 text-xs sm:text-[14px] font-semibold text-white hover:bg-[#141327] transition-colors">
                        {SUCCESS.servicesLabel} <ArrowRight size={14} />
                      </a>
                      <button onClick={() => { setSubmitted(false); setForm({ firstName:"", lastName:"", email:"", phone:"", company:"", enquiryType:"", message:"", consent:false }); }}
                        className="flex items-center gap-2 rounded-full border border-[#34325d]/20 px-6 py-3 text-xs sm:text-[14px] font-medium text-[#34325d] hover:bg-[#34325d]/5 transition-colors cursor-pointer">
                        {SUCCESS.anotherLabel}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ── Form ── */
                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <Field label={FL.firstNameLabel} required error={errors.firstName}>
                        <Input
                          type="text"
                          placeholder={FL.firstNamePlaceholder}
                          value={form.firstName}
                          onChange={e => handleChange("firstName", e.target.value)}
                          style={{ borderColor: errors.firstName ? "#B3401F" : undefined }}
                        />
                      </Field>
                      <Field label={FL.lastNameLabel} required error={errors.lastName}>
                        <Input
                          type="text"
                          placeholder={FL.lastNamePlaceholder}
                          value={form.lastName}
                          onChange={e => handleChange("lastName", e.target.value)}
                          style={{ borderColor: errors.lastName ? "#B3401F" : undefined }}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <Field label={FL.emailLabel} required error={errors.email}>
                        <Input
                          type="email"
                          placeholder={FL.emailPlaceholder}
                          value={form.email}
                          onChange={e => handleChange("email", e.target.value)}
                          style={{ borderColor: errors.email ? "#B3401F" : undefined }}
                        />
                      </Field>
                      <Field label={FL.phoneLabel} error={errors.phone}>
                        <Input
                          type="tel"
                          placeholder={FL.phonePlaceholder}
                          value={form.phone}
                          onChange={e => handleChange("phone", e.target.value)}
                        />
                      </Field>
                    </div>

                    <Field label={FL.companyLabel} error={errors.company}>
                      <Input
                        type="text"
                        placeholder={FL.companyPlaceholder}
                        value={form.company}
                        onChange={e => handleChange("company", e.target.value)}
                      />
                    </Field>

                    <Field label={FL.enquiryLabel} required error={errors.enquiryType}>
                      <Select
                        value={form.enquiryType}
                        onChange={e => handleChange("enquiryType", e.target.value)}
                        style={{ borderColor: errors.enquiryType ? "#B3401F" : undefined }}
                      >
                        <option value="">{FL.enquiryPlaceholder}</option>
                        {ENQUIRY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </Select>
                    </Field>

                    <Field label={FL.messageLabel} required error={errors.message}>
                      <Textarea
                        rows={5}
                        placeholder={FL.messagePlaceholder}
                        value={form.message}
                        onChange={e => handleChange("message", e.target.value)}
                        style={{ borderColor: errors.message ? "#B3401F" : undefined }}
                      />
                      <p className="text-[11px] text-[#0A1F1C]/35 -mt-1">
                        {form.message.length} / 1,000 characters
                      </p>
                    </Field>

                    {/* Consent */}
                    <div>
                      <label className="flex items-start gap-3 cursor-pointer select-none">
                        <div className="relative mt-0.5 shrink-0">
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={form.consent}
                            onChange={e => handleChange("consent", e.target.checked)}
                          />
                          <div
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-all"
                            style={{
                              borderColor: form.consent ? "#373461" : errors.consent ? "#B3401F" : "rgba(10,31,28,0.20)",
                              background: form.consent ? "#373461" : "white",
                            }}
                          >
                            {form.consent && <CheckCircle2 size={12} className="text-white" />}
                          </div>
                        </div>
                        <span className="text-xs sm:text-[13px] leading-relaxed text-[#34325d]/70">
                          {FL.consentLead}{" "}
                          <a href="/privacy-policy" className="text-[#34325d] font-medium underline hover:text-[#C49A3A]">{FL.consentLinkLabel}</a>{" "}
                          {FL.consentTail}
                        </span>
                      </label>
                      {errors.consent && (
                        <p className="mt-1.5 flex items-center gap-1 text-[12px] text-[#B3401F]">
                          <AlertCircle size={11} /> {errors.consent}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#34325d] py-3.5 sm:py-4 text-xs sm:text-[15px] font-semibold text-[#ffffff] shadow-lg shadow-[#34325d]/20 transition-all hover:bg-[#141327] disabled:opacity-70 active:scale-[0.99] cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          {FL.sendingLabel}
                        </>
                      ) : (
                        <>
                          <Send size={16} /> {FL.submitLabel}
                        </>
                      )}
                    </button>

                    <p className="text-left text-[11px] text-[#34325d]/50">
                      {FL.privacyNote}
                    </p>
                  </form>
                )}
              </motion.div>

              {/* ── Sidebar ── */}
              <motion.div 
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-50px" }}
                variants={staggerContainer}
                className="flex flex-col gap-6"
              >
                {/* What happens next */}
                <motion.div variants={fadeInUp} className="rounded-2xl border border-white/8 bg-[#191735] p-5 sm:p-6 text-white">
                  <p className="mb-5 text-[11px] font-bold uppercase tracking-widest text-white/40">{NEXT.label}</p>
                  <div className="space-y-5">
                    {NEXT_STEPS.map((step: any, i: number, arr: any[]) => (
                      <div key={step.num} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 text-[11px] font-bold text-white bg-white/5">
                            {step.num}
                          </div>
                          {i < arr.length - 1 && (
                            <div className="mt-1 w-px flex-1 bg-white/10" style={{ minHeight: "1.5rem" }} />
                          )}
                        </div>
                        <div className="pb-2">
                          <p className="text-[13px] font-semibold text-white">{step.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-white/50">{step.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>

                {/* Book a call */}
                <motion.div variants={fadeInUp} className="rounded-2xl border border-[#34325d]/20 bg-[#34325d]/5 p-5 sm:p-6">
                  <div className="flex items-center gap-2 mb-2 sm:mb-3">
                    <Phone size={16} className="text-[#34325d]" />
                    <p className="font-semibold text-[#34325d] text-sm sm:text-base">{BOOK_CALL.title}</p>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#34325d]/70 mb-4 leading-relaxed">
                    {BOOK_CALL.body}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBookCallOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#34325d]/30 bg-[#34325d]/10 px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-[#34325d] hover:bg-[#34325d]/15 transition-colors"
                  >
                    {BOOK_CALL.buttonLabel} <ArrowRight size={13} />
                  </button>
                </motion.div>

                {/* Social links */}
                <motion.div variants={fadeInUp} className="rounded-2xl border border-[#34325d]/20 bg-[#34325d]/5 p-5 sm:p-6">
                  <p className="mb-4 text-[11px] font-bold uppercase tracking-widest text-[#34325d]">{LABELS.followLabel}</p>
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                    {SOCIALS.map(({ icon: Icon, label, href, color }) => (
                      <a key={label} href={href}
                        className="flex items-center gap-2 rounded-xl border border-[#34325d]/15 bg-white px-3 py-2.5 text-xs font-medium text-[#34325d] transition-all hover:border-[#34325d]/30 hover:bg-[#34325d]/5">
                        <Icon size={14} style={{ color }} />
                        <span className="truncate">{label}</span>
                      </a>
                    ))}
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════
            OFFICES
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={fadeInUp}
          >
            <div className="flex items-center gap-2 mb-4">
              <span className="h-px w-6 sm:w-8 bg-gray-300" />
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-gray-400">{OFFICES_HEADING.eyebrow}</span>
            </div>
            <div className="mb-8 sm:mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl text-[#0A1F1C] font-bold sm:font-semibold">
                {OFFICES_HEADING.title}
              </h2>
              <p className="max-w-xs text-xs sm:text-[14px] text-[#0A1F1C]/55">
                {OFFICES_HEADING.subtitle}
              </p>
            </div>
          </motion.div>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={staggerContainer}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {OFFICES.map((office) => (
              <motion.div 
                key={office.city}
                variants={fadeInUp}
                className="group rounded-3xl border border-[#0A1F1C]/8 bg-white p-6 sm:p-7 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#0A1F1C]/5"
              >
                {/* City header */}
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{office.flag}</span>
                    <p className="font-serif text-xl sm:text-2xl font-semibold text-[#0A1F1C]">{office.city}</p>
                  </div>
                  {/* Live dot */}
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#34325d]">
                    <span className="h-2 w-2 rounded-full bg-[#34325d] animate-pulse" />
                    Open
                  </span>
                </div>

                {/* Details */}
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <MapPin size={14} className="mt-0.5 shrink-0" style={{ color: office.color }} />
                    <p className="text-xs sm:text-[13px] text-[#0A1F1C]/70 leading-relaxed">{office.address}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Phone size={14} className="shrink-0" style={{ color: office.color }} />
                    <a href={`tel:${office.phone}`} className="text-xs sm:text-[13px] text-[#0A1F1C]/70 hover:text-[#0A1F1C] transition-colors">
                      {office.phone}
                    </a>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Mail size={14} className="shrink-0" style={{ color: office.color }} />
                    <a href={`mailto:${office.email}`} className="text-xs sm:text-[13px] text-[#0A1F1C]/70 hover:text-[#0A1F1C] transition-colors truncate">
                      {office.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Clock size={14} className="shrink-0" style={{ color: office.color }} />
                    <p className="text-xs sm:text-[13px] text-[#0A1F1C]/70">{office.hours}</p>
                  </div>
                </div>

                {/* Map placeholder */}
                <div className="mt-5 h-28 sm:h-32 overflow-hidden rounded-2xl border border-[#0A1F1C]/6 bg-[#F7F5F0]"
                  style={{ background: `linear-gradient(135deg, ${office.color}08, ${office.color}04)` }}>
                  <div className="flex h-full items-center justify-center gap-2 text-[#0A1F1C]/30">
                    <MapPin size={18} style={{ color: office.color }} />
                    <span className="text-xs font-medium">{office.city} Office</span>
                  </div>
                </div>

                <a href={office.mapUrl}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors hover:text-[#0A1F1C]"
                  style={{ color: office.color }}>
                  <Globe2 size={12} /> {LABELS.directionsLabel}
                </a>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* ════════════════════════════
            QUICK FAQ STRIP
        ════════════════════════════ */}
        <section className="bg-gradient-to-r from-gray-900 to-gray-800 text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeInUp}
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="h-px w-6 sm:w-8 bg-white/40" />
                <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-white/60">{FAQ_TEASER.eyebrow}</span>
              </div>
              <h2 className="mb-8 font-serif text-2xl sm:text-3xl text-white font-bold sm:font-semibold">
                {FAQ_TEASER.title}
              </h2>
            </motion.div>

            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={staggerContainer}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {FAQ_ITEMS.map(({ q, a }) => (
                <motion.div key={q} variants={fadeInUp} className="rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <p className="font-serif text-sm sm:text-base font-semibold text-white mb-2">{q}</p>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-white/60">{a}</p>
                </motion.div>
              ))}
            </motion.div>

            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeInUp}
              className="mt-8 text-center"
            >
              <a href="/faqs" className="inline-flex items-center gap-2 text-xs sm:text-[14px] font-semibold text-white hover:text-white/70 transition-colors">
                View all FAQs <ArrowRight size={14} />
              </a>
            </motion.div>
          </div>
        </section>
      </div>
      <CTAFooter />
      {bookCallOpen && <BookCallModal accent="#34325d" onClose={() => setBookCallOpen(false)} />}
    </>
  );
}