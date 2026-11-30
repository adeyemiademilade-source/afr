import { Head, Link, Form, usePage } from '@inertiajs/react';
import { useState, useRef, useEffect, ReactNode } from 'react';
import { VerifyEmailModal } from '@/components/verify-email-modal';
import { login } from '@/routes';
import { store } from '@/routes/register';
import Logo from '../../../assets/img/logo.jpg';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import GoogleLoginButton from '@/components/google-login-button';

/**
 * DASFORMATION — Register
 * Design system: purple (#34325d) + accent (#66639e) on warm cream (#FAF7F0)
 * Responsive layout update + scroll-triggered reveal animations.
 */

/* ══════════════════════════════════════════════════════════
   SCROLL ANIMATION WRAPPER COMPONENT
══════════════════════════════════════════════════════════ */
interface FadeInSectionProps {
    children: ReactNode;
    className?: string;
    delay?: number;
}

function FadeInSection({ children, className = "", delay = 0 }: FadeInSectionProps) {
    const [isVisible, setVisible] = useState(false);
    const domRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setVisible(true);
                        if (domRef.current) observer.unobserve(domRef.current);
                    }
                });
            },
            { threshold: 0.1 }
        );

        const currentRef = domRef.current;
        if (currentRef) observer.observe(currentRef);

        return () => {
            if (currentRef) observer.unobserve(currentRef);
        };
    }, []);

    return (
        <div
            ref={domRef}
            style={{ transitionDelay: `${delay}ms` }}
            className={`transition-all duration-700 ease-out transform ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
            } ${className}`}
        >
            {children}
        </div>
    );
}

type Props = {
    /** Admin-editable copy (Admin > Website Pages > "Register"), merged with defaults server-side. */
    page: { title: string };
    sections: {
        brand_panel: { heading: string; steps: string[]; tags: string[] };
        header: { title: string; subtitle: string };
        form: {
            divider_text: string;
            google_label: string;
            name_label: string;
            email_label: string;
            phone_label: string;
            password_label: string;
            password_confirmation_label: string;
            terms_prefix: string;
            terms_link_label: string;
            terms_joiner: string;
            privacy_link_label: string;
            submit_label: string;
            login_prompt: string;
            login_link_label: string;
        };
    };
};

export default function Register({ page, sections }: Props) {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const { brand_panel: brand, header, form } = sections;

    const { verifiedRedirectUrl } = usePage<{ verifiedRedirectUrl?: string }>().props;

    const floatingLabelClasses =
        "absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#5C5C52]/60 transition-all duration-150 pointer-events-none " +
        "peer-focus:top-2.5 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:text-[#34325d] " +
        "peer-[:not(:placeholder-shown)]:top-2.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:text-[#5C5C52]";

    const fieldClasses =
        "peer block w-full rounded-md border border-[#34325d]/15 bg-white px-3.5 pt-5 pb-2 text-sm text-[#34325d] " +
        "focus:border-[#34325d] focus:outline-none focus:ring-2 focus:ring-[#66639e]/40 transition-colors";

    return (
        <>
            {verifiedRedirectUrl && <VerifyEmailModal redirectUrl={verifiedRedirectUrl} />}

            <Head title={page.title}>
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
                    rel="stylesheet"
                />
            </Head>
            <div className="min-h-screen w-full flex bg-[#fafaff] font-[DM_Sans] overflow-x-hidden">
                {/* ---------- Left: brand / seal panel ---------- */}
                <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-gradient-to-r from-[#1d1c35] to-[#0f0d2d] text-[#FAF7F0]">
                    <div className="absolute inset-0 opacity-[0.07] pointer-events-none">
                        <svg width="100%" height="100%" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice">
                            <defs>
                                <pattern id="grid-reg" width="40" height="40" patternUnits="userSpaceOnUse">
                                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#66639e" strokeWidth="0.5" />
                                </pattern>
                            </defs>
                            <rect width="600" height="800" fill="url(#grid-reg)" />
                        </svg>
                    </div>

                    <div className="relative z-10 flex flex-col justify-between h-full w-full px-8 xl:px-12 py-10 xl:py-14">
                        {/* Logo */}
                        <FadeInSection delay={100}>
                            <a href="/" className="inline-block focus:outline-none">
                                <img src={Logo} alt="DASFORMATION Logo" className="w-24 rounded-md shadow-sm" />
                            </a>
                        </FadeInSection>

                        <div className="flex flex-col gap-10 my-auto py-6">
                            <FadeInSection delay={200}>
                                <div className="flex flex-col items-center gap-6">
                                    <div className="text-center max-w-xs">
                                        <h2 className="font-[Syne] text-xl xl:text-2xl font-semibold leading-snug">
                                            {brand.heading}
                                        </h2>
                                    </div>
                                </div>
                            </FadeInSection>

                            <FadeInSection delay={300}>
                                <ol className="space-y-4 text-xs xl:text-sm text-[#FAF7F0]/80">
                                    {brand.steps.map((step, i) => (
                                        <li key={i} className="flex gap-3 items-start">
                                            <span className="font-[Syne] text-[#66639e] font-semibold">
                                                {String(i + 1).padStart(2, '0')}
                                            </span>
                                            <span>{step}</span>
                                        </li>
                                    ))}
                                </ol>
                            </FadeInSection>
                        </div>

                        <FadeInSection delay={400}>
                            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 xl:gap-6 text-xs text-[#FAF7F0]/60">
                                {brand.tags.map((tag, i) => (
                                    <span key={i} className="flex items-center gap-4 xl:gap-6">
                                        {i > 0 && <span className="w-1 h-1 rounded-full bg-[#66639e]" />}
                                        <span>{tag}</span>
                                    </span>
                                ))}
                            </div>
                        </FadeInSection>
                    </div>
                </div>

                {/* ---------- Right: form panel ---------- */}
                <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8 sm:py-12 lg:px-12">
                    <div className="w-full max-w-xs sm:max-w-sm">
                        {/* Mobile Logo */}
                        <FadeInSection delay={100} className="lg:hidden mb-8 flex justify-center">
                            <a href="/" className="inline-block focus:outline-none">
                                <img src={Logo} alt="DASFORMATION Logo" className="w-16 rounded-md" />
                            </a>
                        </FadeInSection>

                        {/* Title & Subtitle */}
                        <FadeInSection delay={150} className="text-center lg:text-left">
                            <h1 className="font-[Syne] text-2xl sm:text-3xl font-bold text-[#34325d]">
                                {header.title}
                            </h1>
                            <p className="mt-2 text-xs sm:text-sm text-[#5C5C52]">
                                {header.subtitle}
                            </p>
                        </FadeInSection>

                        <FadeInSection delay={170}>
                            <GoogleLoginButton className="mt-6 sm:mt-8" label={form.google_label} />
                            <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wide text-[#5C5C52]/50">
                                <span className="h-px flex-1 bg-[#34325d]/10" />
                                {form.divider_text}
                                <span className="h-px flex-1 bg-[#34325d]/10" />
                            </div>
                        </FadeInSection>

                        <Form 
                            {...store.form()}
                            resetOnSuccess={['password', 'password_confirmation']}
                            disableWhileProcessing
                            className="space-y-4 sm:space-y-5"
                        >
                           {({ processing, errors }) => (
                                <>
                                    {/* Full Name */}
                                    <FadeInSection delay={200}>
                                        <div className="relative">
                                            <input
                                                id="name"
                                                type="text"
                                                name="name"
                                                autoComplete="name"
                                                required
                                                autoFocus
                                                placeholder=" "
                                                className={fieldClasses}
                                            />
                                            <label htmlFor="name" className={floatingLabelClasses}>
                                                {form.name_label}
                                            </label>
                                            {errors.name && <p className="mt-1.5 text-xs text-red-600">{errors.name}</p>}
                                        </div>
                                    </FadeInSection>

                                    {/* Email */}
                                    <FadeInSection delay={250}>
                                        <div className="relative">
                                            <input
                                                id="email"
                                                type="email"
                                                name="email"
                                                autoComplete="username"
                                                required
                                                placeholder=" "
                                                className={fieldClasses}
                                            />
                                            <label htmlFor="email" className={floatingLabelClasses}>
                                                {form.email_label}
                                            </label>
                                            {errors.email && <p className="mt-1.5 text-xs text-red-600">{errors.email}</p>}
                                        </div>
                                    </FadeInSection>

                                    {/* Phone */}
                                    <FadeInSection delay={300}>
                                        <div className="relative">
                                            <input
                                                id="phone"
                                                type="tel"
                                                name="phone"
                                                autoComplete="tel"
                                                placeholder=" "
                                                className={fieldClasses}
                                            />
                                            <label htmlFor="phone" className={floatingLabelClasses}>
                                                {form.phone_label}
                                            </label>
                                            {errors.phone && <p className="mt-1.5 text-xs text-red-600">{errors.phone}</p>}
                                        </div>
                                    </FadeInSection>

                                    {/* Password */}
                                    <FadeInSection delay={350}>
                                        <div className="relative">
                                            <input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                name="password"
                                                autoComplete="new-password"
                                                required
                                                placeholder=" "
                                                className={fieldClasses + ' pr-12'}
                                            />
                                            <label htmlFor="password" className={floatingLabelClasses}>
                                                {form.password_label}
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((v) => !v)}
                                                className="absolute inset-y-0 right-0 flex items-center px-3.5 text-xs text-[#5C5C52] hover:text-[#34325d] focus:outline-none"
                                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                            >
                                                <span className="text-gray-400 hover:text-[#34325d] transition-colors">
                                                    {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                                                </span>
                                            </button>
                                            {errors.password && <p className="mt-1.5 text-xs text-red-600">{errors.password}</p>}
                                        </div>
                                    </FadeInSection>

                                    {/* Confirm Password */}
                                    <FadeInSection delay={400}>
                                        <div className="relative">
                                            <input
                                                id="password_confirmation"
                                                type={showConfirm ? 'text' : 'password'}
                                                autoComplete="new-password"
                                                required
                                                placeholder=" "
                                                name="password_confirmation"
                                                className={fieldClasses + ' pr-12'}
                                            />
                                            <label htmlFor="password_confirmation" className={floatingLabelClasses}>
                                                {form.password_confirmation_label}
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirm((v) => !v)}
                                                className="absolute inset-y-0 right-0 flex items-center px-3.5 text-xs text-[#5C5C52] hover:text-[#34325d] focus:outline-none"
                                                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                                            >
                                                <span className="text-gray-400 hover:text-[#34325d] transition-colors">
                                                    {showConfirm ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                                                </span>
                                            </button>
                                            {errors.password_confirmation && (
                                                <p className="mt-1.5 text-xs text-red-600">{errors.password_confirmation}</p>
                                            )}
                                        </div>
                                    </FadeInSection>

                                    {/* Terms Checkbox */}
                                    <FadeInSection delay={450}>
                                        <div>
                                            <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#5C5C52] cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    name="terms"
                                                    required
                                                    className="mt-0.5 h-4 w-4 rounded border-[#34325d]/25 text-[#34325d] focus:ring-[#66639e]/40"
                                                />
                                                <span>
                                                    {form.terms_prefix}{' '}
                                                    <Link href="/terms-of-service" onClick={(e) => e.stopPropagation()} className="font-medium text-[#34325d] hover:underline">
                                                        {form.terms_link_label}
                                                    </Link>{' '}
                                                    {form.terms_joiner}{' '}
                                                    <Link href="/privacy-policy" onClick={(e) => e.stopPropagation()} className="font-medium text-[#34325d] hover:underline">
                                                        {form.privacy_link_label}
                                                    </Link>
                                                </span>
                                            </label>
                                            {errors.terms && <p className="mt-1.5 text-xs text-red-600">{errors.terms}</p>}
                                        </div>
                                    </FadeInSection>

                                    {/* Submit Button */}
                                    <FadeInSection delay={500}>
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className="w-full flex justify-center rounded-md items-center gap-2.5 bg-[#34325d] px-4 py-3 text-xs sm:text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#34325d]/90 focus:outline-none focus:ring-2 focus:ring-[#66639e] focus:ring-offset-2 focus:ring-offset-[#FAF7F0] disabled:opacity-60"
                                        >
                                            {processing && <Spinner />}
                                            <span>{form.submit_label}</span>
                                        </button>
                                    </FadeInSection>
                                </>
                           )} 
                        </Form>

                        {/* Login Link */}
                        <FadeInSection delay={550}>
                            <p className="mt-6 sm:mt-8 text-center text-xs sm:text-sm text-[#5C5C52]">
                                {form.login_prompt}{' '}
                                <Link href={login()} className="font-medium text-[#34325d] hover:underline">
                                    {form.login_link_label}
                                </Link>
                            </p>
                        </FadeInSection>
                    </div>
                </div>
            </div>
        </>
    );
}