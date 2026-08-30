import { Head, Link, Form } from '@inertiajs/react';
import { useState, useRef, useEffect, ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';
import Logo from '../../../assets/img/logo.jpg';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import GoogleLoginButton from '@/components/google-login-button';

/**
 * DASFORMATION — Login
 * Design system: purple (#34325d, ~ brand #373461) + gold on warm cream (#FAF7F0)
 * Responsive layout update + scroll-triggered reveal animations.
 */

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister: boolean;
};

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

export default function Login({ status, canResetPassword, canRegister }: Props) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const floatingLabelClasses =
        "absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#5C5C52]/60 transition-all duration-150 pointer-events-none " +
        "peer-focus:top-2.5 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:text-[#34325d] " +
        "peer-[:not(:placeholder-shown)]:top-2.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:text-[#5C5C52]";

    const fieldClasses =
        "peer block w-full rounded-md border border-[#34325d]/15 bg-white px-3.5 pt-5 pb-2 text-sm text-[#34325d] " +
        "focus:border-[#34325d] focus:outline-none focus:ring-2 focus:ring-[#34325d]/40 transition-colors";

    return (
        <>
            <Head title="Log in — DASFORMATION">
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

            <div className="min-h-screen w-full flex bg-[#fafaff] font-[DM_Sans] overflow-x-hidden">
                {/* ---------- Left: brand / seal panel ---------- */}
                <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-gradient-to-r from-[#1d1c35] to-[#0f0d2d] text-[#fafaff]">
                    <div className="absolute inset-0 opacity-[0.07] pointer-events-none">
                        <svg width="100%" height="100%" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice">
                            <defs>
                                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#34325d" strokeWidth="0.5" />
                                </pattern>
                            </defs>
                            <rect width="600" height="800" fill="url(#grid)" />
                        </svg>
                    </div>

                    <div className="relative z-10 flex flex-col justify-between h-full w-full px-8 xl:px-12 py-10 xl:py-14">
                        {/* Logo */}
                        <FadeInSection delay={100}>
                            <a href="/" className="inline-block focus:outline-none">
                                <img src={Logo} alt="DASFORMATION Logo" className="w-24 rounded-md shadow-sm" />
                            </a>
                        </FadeInSection>

                        {/* Seal / ribbon signature element */}
                        <FadeInSection delay={250} className="my-auto py-8">
                            <div className="flex flex-col items-center gap-8 text-center max-w-sm mx-auto">
                                <div className="space-y-3">
                                    <h2 className="font-[Syne] text-xl xl:text-2xl font-semibold leading-snug">
                                        Every filing, one dashboard.
                                    </h2>
                                    <p className="text-xs xl:text-sm text-[#FAF7F0]/70 leading-relaxed">
                                        Track your CAC registration, manage compliance documents, and pay filing
                                        fees — all in one place, built for Nigerian founders.
                                    </p>
                                </div>
                            </div>
                        </FadeInSection>

                        {/* Features List */}
                        <FadeInSection delay={400}>
                            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 xl:gap-6 text-xs text-[#FAF7F0]/60">
                                <span>Business Registration</span>
                                <span className="w-1 h-1 rounded-full bg-[#34325d]" />
                                <span>Post-Incorporation</span>
                                <span className="w-1 h-1 rounded-full bg-[#34325d]" />
                                <span>Compliance</span>
                            </div>
                        </FadeInSection>
                    </div>
                </div>

                {/* ---------- Right: form panel ---------- */}
                <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8 sm:py-12 lg:px-12">
                    <div className="w-full max-w-xs sm:max-w-sm">
                        {/* Mobile Logo */}
                        <FadeInSection delay={100} className="lg:hidden mb-8">
                            <div className="font-[Syne] text-xl font-bold text-[#34325d]">
                                DAS<span className="text-[#34325d]">FORMATION</span>
                            </div>
                        </FadeInSection>

                        {/* Header text */}
                        <FadeInSection delay={150}>
                            <h1 className="font-[Syne] text-2xl sm:text-3xl font-bold text-[#66639e]">
                                Welcome back
                            </h1>
                            <p className="mt-2 text-xs sm:text-sm text-[#5C5C52]">
                                Log in to continue your business registration.
                            </p>
                        </FadeInSection>

                        {status && (
                            <FadeInSection delay={200}>
                                <div className="mt-6 rounded-md border border-[#34325d]/40 bg-[#34325d]/10 px-4 py-3 text-xs sm:text-sm text-[#34325d]">
                                    {status}
                                </div>
                            </FadeInSection>
                        )}

                        <FadeInSection delay={220}>
                            <GoogleLoginButton className="mt-6 sm:mt-8" />
                            <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wide text-[#5C5C52]/50">
                                <span className="h-px flex-1 bg-[#34325d]/10" />
                                or log in with email
                                <span className="h-px flex-1 bg-[#34325d]/10" />
                            </div>
                        </FadeInSection>

                        <Form 
                            {...store.form()}
                            resetOnSuccess={['password']}
                            className="space-y-4 sm:space-y-5"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <FadeInSection delay={250}>
                                        <div className="relative">
                                            <input
                                                id="email"
                                                type="email"
                                                name="email"
                                                autoComplete="username"
                                                required
                                                autoFocus
                                                placeholder=" "
                                                tabIndex={1}
                                                className={fieldClasses}
                                            />
                                            <label htmlFor="email" className={floatingLabelClasses}>
                                                Email address
                                            </label>
                                            {errors.email && (
                                                <p className="mt-1.5 text-xs text-red-600">{errors.email}</p>
                                            )}
                                        </div>
                                    </FadeInSection>

                                    <FadeInSection delay={300}>
                                        <div>
                                            <div className="relative">
                                                <input
                                                    id="password"
                                                    name="password"
                                                    required
                                                    tabIndex={2}
                                                    type={showPassword ? 'text' : 'password'}
                                                    autoComplete="current-password"
                                                    placeholder=" "
                                                    className={fieldClasses + ' pr-12'}
                                                />
                                                <label htmlFor="password" className={floatingLabelClasses}>
                                                    Password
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
                                            </div>
                                            {errors.password && (
                                                <p className="mt-1.5 text-xs text-red-600">{errors.password}</p>
                                            )}
                                            {canResetPassword && (
                                                <div className="mt-2 text-right">
                                                    <Link
                                                        href={request()}
                                                        tabIndex={5}
                                                        className="text-xs font-medium text-[#34325d]/70 hover:text-[#34325d] transition-colors"
                                                    >
                                                        Forgot password?
                                                    </Link>
                                                </div>
                                            )}
                                        </div>
                                    </FadeInSection>

                                    <FadeInSection delay={350}>
                                        <label className="flex items-center gap-2 text-xs sm:text-sm text-[#5C5C52] cursor-pointer">
                                            <input
                                                type="checkbox"
                                                name="remember"
                                                tabIndex={3}
                                                className="h-4 w-4 rounded border-[#34325d]/25 text-[#34325d] focus:ring-[#34325d]/40"
                                            />
                                            Keep me signed in
                                        </label>
                                    </FadeInSection>

                                    <FadeInSection delay={400}>
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            tabIndex={4}
                                            data-test="login-button"
                                            className="w-full flex justify-center rounded-md items-center gap-2.5 bg-[#34325d] px-4 py-3 text-xs sm:text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#34325d]/90 focus:outline-none focus:ring-2 focus:ring-[#66639e] focus:ring-offset-2 focus:ring-offset-[#FAF7F0] disabled:opacity-60"
                                        >
                                            {processing && <Spinner />}
                                            Log in
                                        </button>
                                    </FadeInSection>

                                    {canRegister && (
                                        <FadeInSection delay={450}>
                                            <p className="mt-6 sm:mt-8 text-center text-xs sm:text-sm text-[#5C5C52]">
                                                New to DASformation?{' '}
                                                <Link href="/register" className="font-medium text-[#34325d] hover:underline" tabIndex={6}>
                                                    Start your registration
                                                </Link>
                                            </p>
                                        </FadeInSection>
                                    )}
                                </>
                            )}
                        </Form>
                    </div>
                </div>
            </div>
        </>
    );
}