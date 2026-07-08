import React, { useState } from "react";
import {
  Phone, Mail, MapPin, Clock, Send, ArrowRight,
  Menu, X, MessageCircle, CheckCircle2, ChevronDown,
  Building2, Globe2, Linkedin, Twitter, Facebook,
  Instagram, Users, Shield, Zap, AlertCircle,
  User, Briefcase, FileText,
} from "lucide-react";
import ScrollMeter from "@/components/ui/scroll-meter";
import CTAFooter from "@/components/ui/cta-footer";
import { Head } from "@inertiajs/react";
import Header3 from "@/components/ui/header-3";

/**
 * Formation — Contact Page
 * Hero · contact form · offices · channels · map pins · FAQ strip · footer
 */

/* ══════════════════════════════════════════════════════════
   OFFICES
══════════════════════════════════════════════════════════ */
const OFFICES = [
  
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
    city: "Woverhampton",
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
const CHANNELS = [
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
   ENQUIRY TYPES
══════════════════════════════════════════════════════════ */
const ENQUIRY_TYPES = [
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

const SOCIALS = [
  { icon: Twitter,   label: "X (Twitter)", href: "#", color: "#34325d" },
  { icon: Linkedin,  label: "LinkedIn",    href: "#", color: "#34325d" },
  { icon: Facebook,  label: "Facebook",    href: "#", color: "#34325d" },
  { icon: Instagram, label: "Instagram",   href: "#", color: "#34325d" },
];

/* ══════════════════════════════════════════════════════════
   FORM FIELD COMPONENTS
══════════════════════════════════════════════════════════ */
function Field({ label, required, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-semibold text-[#0A1F1C]">
        {label} {required && <span className="text-[#B3401F]">*</span>}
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
      className={`rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-3 text-[14px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/30 outline-none transition focus:border-[#0B6E4F] focus:ring-3 focus:ring-[#0B6E4F]/12 ${className}`}
      {...props}
    />
  );
}

function Textarea({ className = "", ...props }) {
  return (
    <textarea
      className={`rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-3 text-[14px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/30 outline-none transition focus:border-[#0B6E4F] focus:ring-3 focus:ring-[#0B6E4F]/12 resize-none ${className}`}
      {...props}
    />
  );
}

function Select({ className = "", children, ...props }) {
  return (
    <div className="relative">
      <select
        className={`w-full appearance-none rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-3 pr-10 text-[14px] text-[#0A1F1C] outline-none transition focus:border-[#0B6E4F] focus:ring-3 focus:ring-[#0B6E4F]/12 cursor-pointer ${className}`}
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
  const [mobileMenu, setMobileMenu] = useState(false);

  /* Form state */
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    company: "", enquiryType: "", message: "", consent: false,
  });
  const [errors, setErrors]   = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: "" }));
  }

  function validate() {
    const e = {};
    if (!form.firstName.trim()) e.firstName = "First name is required";
    if (!form.lastName.trim())  e.lastName  = "Last name is required";
    if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email)) e.email = "A valid email address is required";
    if (!form.enquiryType) e.enquiryType = "Please select an enquiry type";
    if (!form.message.trim() || form.message.trim().length < 20)
      e.message = "Please provide a message of at least 20 characters";
    if (!form.consent) e.consent = "You must agree to our privacy policy to submit";
    return e;
  }

  function handleSubmit(e) {
    e.preventDefault();
    const e2 = validate();
    if (Object.keys(e2).length > 0) { setErrors(e2); return; }
    setSubmitting(true);
    setTimeout(() => { setSubmitting(false); setSubmitted(true); }, 1400);
  }

  return (
    <>

        <Head title="Meet the team at DAS Formation">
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

        <div className="font-sans antialiased bg-white">

            <ScrollMeter containerRef={null} />
            <Header3 />

      
      {/* ════════════════════════════
          HERO
      ════════════════════════════ */}
      <section className="relative overflow-hidden bg-linear-to-r from-[#18172b] to-[#0b0924]">        

        <div className="relative z-10 mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-18">
          <div className="grid grid-cols-1 items-center">

            {/* Left: copy */}
            <div>
              <div className="flex items-center gap-2 mb-5">
                <span className="h-px w-8 bg-gray-400" />
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">Contact us</span>
              </div>
              <h1 className="font-serif text-[3rem] leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
                We are here to{" "}
                <span className="italic ">help you build.</span>
              </h1>
              <p className="mt-5 text-[17px] leading-relaxed text-white/60">
                Whether you are ready to register, have a question about our services, or simply want to talk through the right structure for your business — our team is available and ready to assist.
              </p>

              
              {/* Quick channels */}
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="tel:+2348001234567"
                  className="flex items-center gap-2 rounded-full bg-blue-500 px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-blue-600 transition-colors">
                  <Phone size={14} /> Call us
                </a>
                <a href="https://wa.me/2348001234567"
                  className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-[14px] font-medium text-white hover:bg-white/8 transition-colors">
                  <MessageCircle size={14} /> WhatsApp
                </a>
                <a href="mailto:hello@formation.ng"
                  className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-[14px] font-medium text-white hover:bg-white/8 transition-colors">
                  <Mail size={14} /> Email
                </a>
              </div>
            </div>

            {/* Right: stat cards */}
            {/* <div className="grid grid-cols-2 gap-4">
              {[
                { value: "< 1 hr",   label: "Average response time",     color: "#34325d" },
                { value: "5,200+",   label: "Businesses we have helped", color: "#34325d" },
                { value: "3",        label: "Offices across Nigeria",     color: "#34325d" },
                { value: "30+",      label: "Advisors ready to assist",   color: "#34325d" },
              ].map(({ value, label, color }) => (
                <div key={label} className="rounded-2xl border border-white/8 bg-white/5 p-5">
                  <p className="font-serif text-3xl font-bold" style={{ color }}>{value}</p>
                  <p className="mt-1 text-[12px] text-white/45">{label}</p>
                </div>
              ))}
            </div> */}
          </div>
        </div>
      </section>

      {/* ════════════════════════════
          CONTACT CHANNELS STRIP
      ════════════════════════════ */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-10 lg:py-16">
        <div className="flex items-center gap-2 mb-6">
          <span className="h-px w-8 bg-gray-300" />
          <span className="text-xs font-semibold uppercase tracking-widest text-gray-300">Get in touch</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CHANNELS.map((ch) => {
            const Icon = ch.icon;
            return (
              <a key={ch.label} href={ch.href}
                className="group flex items-start gap-4 rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-[#0A1F1C]/14">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors"
                  style={{ background: ch.color + "12" }}>
                  <Icon size={20} style={{ color: ch.color }} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">{ch.label}</p>
                  <p className="mt-0.5 truncate font-semibold text-[#0A1F1C]">{ch.value}</p>
                  <p className="mt-0.5 text-[12px] text-[#0A1F1C]/45">{ch.sub}</p>
                  <span className="mt-2 flex items-center gap-1 text-[12px] font-semibold transition-all group-hover:gap-1.5"
                    style={{ color: ch.color }}>
                    {ch.cta} <ArrowRight size={11} />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* ════════════════════════════
          CONTACT FORM + SIDEBAR
      ════════════════════════════ */}
      <section className="bg-gray-50">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <div className="grid grid-cols-1 gap-14 lg:grid-cols-[1fr_380px]">

            {/* ── FORM ── */}
            <div className="bg-white shadow-lg rounded-3xl p-4">
              <div className="flex items-center gap-2 mb-4">
                <span className="h-px w-8 bg-[#34325d]/50" />
                <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]/50">Send us a message</span>
              </div>
              <h2 className="mb-8 font-serif text-3xl font-semibold text-[#34325d] sm:text-4xl">
                Tell us about your business.
              </h2>

              {submitted ? (
                /* ── Success state ── */
                <div className="flex flex-col items-center rounded-3xl border border-white/8 bg-white/5 px-8 py-16 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0B6E4F]/20 mb-5">
                    <CheckCircle2 size={32} className="text-[#0B6E4F]" />
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-white">Message received.</h3>
                  <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/60">
                    Thank you for reaching out. A Formation advisor will review your enquiry and respond to{" "}
                    <span className="font-semibold text-white">{form.email}</span>{" "}
                    within one business hour during working hours (Monday – Friday, 8am – 6pm WAT).
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-4">
                    <a href="#" className="flex items-center gap-2 rounded-full bg-[#34325d] px-6 py-3 text-[14px] font-semibold text-[#0A1F1C] hover:bg-[#C49A3A] transition-colors">
                      View our services <ArrowRight size={14} />
                    </a>
                    <button onClick={() => { setSubmitted(false); setForm({ firstName:"", lastName:"", email:"", phone:"", company:"", enquiryType:"", message:"", consent:false }); }}
                      className="flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-[14px] font-medium text-white hover:bg-white/8 transition-colors">
                      Send another message
                    </button>
                  </div>
                </div>
              ) : (
                /* ── Form ── */
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <Field label="First name" required error={errors.firstName}>
                      <Input
                        type="text"
                        placeholder="Adaeze"
                        value={form.firstName}
                        onChange={e => handleChange("firstName", e.target.value)}
                        style={{ borderColor: errors.firstName ? "#B3401F" : undefined }}
                      />
                    </Field>
                    <Field label="Last name" required error={errors.lastName}>
                      <Input
                        type="text"
                        placeholder="Okonkwo"
                        value={form.lastName}
                        onChange={e => handleChange("lastName", e.target.value)}
                        style={{ borderColor: errors.lastName ? "#B3401F" : undefined }}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <Field label="Email address" required error={errors.email}>
                      <Input
                        type="email"
                        placeholder="yourname@company.com"
                        value={form.email}
                        onChange={e => handleChange("email", e.target.value)}
                        style={{ borderColor: errors.email ? "#B3401F" : undefined }}
                      />
                    </Field>
                    <Field label="Phone number" error={errors.phone}>
                      <Input
                        type="tel"
                        placeholder="+234 800 000 0000"
                        value={form.phone}
                        onChange={e => handleChange("phone", e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field label="Company name (if applicable)" error={errors.company}>
                    <Input
                      type="text"
                      placeholder="Your business or company name"
                      value={form.company}
                      onChange={e => handleChange("company", e.target.value)}
                    />
                  </Field>

                  <Field label="What can we help you with?" required error={errors.enquiryType}>
                    <Select
                      value={form.enquiryType}
                      onChange={e => handleChange("enquiryType", e.target.value)}
                      style={{ borderColor: errors.enquiryType ? "#B3401F" : undefined }}
                    >
                      <option value="">Select an enquiry type…</option>
                      {ENQUIRY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </Select>
                  </Field>

                  <Field label="Your message" required error={errors.message}>
                    <Textarea
                      rows={5}
                      placeholder="Tell us about your business, your goals, and how we can help. The more detail you provide, the more useful our first response will be."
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
                    <label className="flex items-start gap-3 cursor-pointer">
                      <div className="relative mt-0.5">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={form.consent}
                          onChange={e => handleChange("consent", e.target.checked)}
                        />
                        <div
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-all"
                          style={{
                            borderColor: form.consent ? "#0B6E4F" : errors.consent ? "#B3401F" : "rgba(10,31,28,0.20)",
                            background: form.consent ? "#0B6E4F" : "white",
                          }}
                        >
                          {form.consent && <CheckCircle2 size={12} className="text-white" />}
                        </div>
                      </div>
                      <span className="text-[13px] leading-relaxed text-[#34325d]/60">
                        I agree to Formation's{" "}
                        <a href="#" className="text-[#34325d] underline hover:text-[#C49A3A]">Privacy Policy</a>{" "}
                        and consent to being contacted by a Formation advisor in response to this enquiry.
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
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#34325d] py-4 text-[15px] font-semibold text-[#ffffff] shadow-lg shadow-[#34325d]/20 transition-all hover:bg-[#141327] disabled:opacity-70 active:scale-[0.99]"
                  >
                    {submitting ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0A1F1C]/30 border-t-[#0A1F1C]" />
                        Sending…
                      </>
                    ) : (
                      <>
                        <Send size={16} /> Send message
                      </>
                    )}
                  </button>

                  <p className="text-left text-[11px] text-[#34325d]/50">
                    All information submitted is treated with strict confidentiality in accordance with our Privacy Policy and the Nigeria Data Protection Act 2023.
                  </p>
                </form>
              )}
            </div>

            {/* ── Sidebar ── */}
            <div className="flex flex-col gap-6">

              {/* What happens next */}
              <div className="rounded-2xl border border-white/8 bg-[#191735] p-6">
                <p className="mb-5 text-[11px] font-bold uppercase tracking-widest text-white/30">What happens next</p>
                <div className="space-y-5">
                  {[
                    { num: "01", color: "#34325d", title: "We receive your message",   body: "Your enquiry lands directly in our advisor queue — not a generic inbox." },
                    { num: "02", color: "#34325d", title: "Advisor assignment",         body: "A named Formation advisor with expertise in your enquiry type is assigned within 30 minutes." },
                    { num: "03", color: "#34325d", title: "Personal response",          body: "You receive a personal, substantive response — not a template — within 1 business hour." },
                    { num: "04", color: "#34325d", title: "Next steps agreed",          body: "If you are ready to proceed, your advisor will send you a payment link and onboarding details." },
                  ].map((step, i, arr) => (
                    <div key={step.num} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold"
                          style={{ borderColor: step.color, color: step.color, background: "rgba(255,255,255,0.03)" }}>
                          {step.num}
                        </div>
                        {i < arr.length - 1 && (
                          <div className="mt-1 w-px flex-1 bg-white/8" style={{ minHeight: "1.5rem" }} />
                        )}
                      </div>
                      <div className="pb-2">
                        <p className="text-[13px] font-semibold text-white">{step.title}</p>
                        <p className="mt-0.5 text-[12px] leading-relaxed text-white/45">{step.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Book a call */}
              <div className="rounded-2xl border border-[#34325d]/25 bg-[#34325d]/8 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Phone size={16} className="text-[#34325d]" />
                  <p className="font-semibold text-[#34325d]">Prefer to speak first?</p>
                </div>
                <p className="text-[13px] text-[#34325d] mb-4">
                  Book a free 15-minute advisory call with a Formation specialist. No commitment, no sales pressure — just clear, practical answers.
                </p>
                <a href="#" className="flex items-center gap-2 rounded-full border border-[#34325d]/40 bg-[#34325d]/10 px-5 py-2.5 text-[13px] font-semibold text-[#34325d] hover:bg-[#34325d]/15 transition-colors">
                  Book a free call <ArrowRight size={13} />
                </a>
              </div>

              {/* Social links */}
              <div className="rounded-2xl border border-[#34325d]/25 bg-[#34325d]/8 p-6">
                <p className="mb-4 text-[11px] font-bold uppercase tracking-widest text-[#34325d]">Follow Formation</p>
                <div className="grid grid-cols-2 gap-3">
                  {SOCIALS.map(({ icon: Icon, label, href, color }) => (
                    <a key={label} href={href}
                      className="flex items-center gap-2.5 rounded-xl border border-[#34325d]/25 bg-[#34325d]/8 px-3.5 py-2.5 text-[12px] font-medium text-[#34325d] transition-all hover:border-[#34325d]/40 hover:text-[#34325d] hover:bg-[#34325d]/10">
                      <Icon size={14} style={{ color }} />
                      {label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════
          OFFICES
      ════════════════════════════ */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="flex items-center gap-2 mb-4">
          <span className="h-px w-8 bg-gray-300" />
          <span className="text-xs font-semibold uppercase tracking-widest text-gray-300">Our offices</span>
        </div>
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-serif text-3xl font-semibold text-[#0A1F1C] sm:text-4xl">
            Find us across Nigeria and Abroad.
          </h2>
          <p className="max-w-xs text-[14px] text-[#0A1F1C]/55">
            All offices are open for client meetings — by appointment. Walk-ins are welcome subject to advisor availability.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {OFFICES.map((office) => (
            <div key={office.city}
              className="group rounded-3xl border border-[#0A1F1C]/8 bg-white p-7 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#0A1F1C]/10">

              {/* City header */}
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{office.flag}</span>
                  <div>
                    <p className="font-serif text-xl font-semibold text-[#0A1F1C]">{office.city}</p>
                  </div>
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
                  <p className="text-[13px] text-[#0A1F1C]/70 leading-relaxed">{office.address}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone size={14} style={{ color: office.color }} />
                  <a href={`tel:${office.phone}`} className="text-[13px] text-[#0A1F1C]/70 hover:text-[#0A1F1C] transition-colors">
                    {office.phone}
                  </a>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail size={14} style={{ color: office.color }} />
                  <a href={`mailto:${office.email}`} className="text-[13px] text-[#0A1F1C]/70 hover:text-[#0A1F1C] transition-colors">
                    {office.email}
                  </a>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock size={14} style={{ color: office.color }} />
                  <p className="text-[13px] text-[#0A1F1C]/70">{office.hours}</p>
                </div>
              </div>

              {/* Map placeholder */}
              <div className="mt-5 h-32 overflow-hidden rounded-2xl border border-[#0A1F1C]/6 bg-[#F7F5F0]"
                style={{ background: `linear-gradient(135deg, ${office.color}08, ${office.color}04)` }}>
                <div className="flex h-full items-center justify-center gap-2 text-[#0A1F1C]/25">
                  <MapPin size={18} style={{ color: office.color }} />
                  <span className="text-[12px] font-medium">{office.city} Office</span>
                </div>
              </div>

              <a href={office.mapUrl}
                className="mt-4 flex items-center gap-1.5 text-[12px] font-semibold transition-colors hover:text-[#0A1F1C]"
                style={{ color: office.color }}>
                <Globe2 size={12} /> Get directions
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════
          QUICK FAQ STRIP
      ════════════════════════════ */}
      <section className="bg-linear-to-r from-gray-900 to-gray-600">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <div className="flex items-center gap-2 mb-4">
            <span className="h-px w-8 bg-[#ffffff]/60" />
            <span className="text-xs font-semibold uppercase tracking-widest text-[#ffffff]">Common questions</span>
          </div>
          <h2 className="mb-8 font-serif text-2xl font-semibold text-white sm:text-3xl">
            Before you get in touch
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                q: "How quickly will you respond?",
                a: "All enquiries submitted during business hours (Monday–Friday, 8am–6pm WAT) are responded to within one business hour. After-hours enquiries receive a response at 8am the following working day.",
              },
              {
                q: "Can I book a free consultation before committing?",
                a: "Yes. Formation offers a free 15-minute advisory call with no commitment and no sales pressure. Use the booking link on this page or simply send us a message requesting a call at a convenient time.",
              },
              {
                q: "I am outside Nigeria — can you still help me?",
                a: "Yes. Formation assists Nigerian diaspora clients and foreign nationals seeking to incorporate in Nigeria from overseas. Our full registration and advisory service is available remotely with no requirement for in-person attendance.",
              },
              {
                q: "What information should I have ready before contacting you?",
                a: "For a registration enquiry: your proposed business name (and 1–2 alternatives), your intended business activities, and the names of any co-directors or shareholders. For an advisory enquiry, a brief description of your situation is sufficient to get started.",
              },
              {
                q: "Do I need to visit an office to register?",
                a: "No. Formation's entire registration process is completed remotely — you submit documents electronically, we handle all CAC filings through our e-filing integration, and your certificate is emailed and then couriered to you. Office visits are entirely optional.",
              },
              {
                q: "How do I check the status of my application?",
                a: "All Formation clients receive real-time status updates by WhatsApp and email at every stage of their application. You can also check your application status through the Formation client portal, accessible from the confirmation email you receive after ordering.",
              },
            ].map(({ q, a }) => (
              <div key={q} className="rounded-2xl border border-white/8 bg-white/4 p-6">
                <p className="font-serif text-base font-semibold text-white mb-2">{q}</p>
                <p className="text-[13px] leading-relaxed text-white/55">{a}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <a href="/faqs" className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#ffffff] hover:text-[#ffffff]/50 transition-colors">
              View all FAQs <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </section>

      

      
    </div>
    <CTAFooter />
    </>
  );
}
