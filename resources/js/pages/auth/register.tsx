import { Head, Link, useForm, Form, usePage } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { VerifyEmailModal } from '@/components/verify-email-modal';
import { login } from '@/routes';
import { store } from '@/routes/register';
import Logo from '../../../assets/img/logo.jpg';
import { EyeIcon, EyeOffIcon } from 'lucide-react';

/**
 * DASFORMATION — Register
 * Same token system as Login.jsx: forest green (#34325d) + gold (#66639e)
 * on warm cream (#FAF7F0), Syne (display) / DM Sans (body).
 *
 * Inputs use the same floating-label pattern as the login page: label
 * sits inside the field at rest and slides up above the border on focus
 * or once the field has a value.
 */
export default function Register() {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    // Set only by InlineAwareRegisterResponse, in response to the POST
    // itself (no redirect/navigation happens) — its presence is what
    // triggers the verify-email modal over this same page.
    const { verifiedRedirectUrl } = usePage<{ verifiedRedirectUrl?: string }>().props;

    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        password_confirmation: '',
        terms: false,
    });

    const submit = (e) => {
        e.preventDefault();
        post('/register', {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    const floatingLabelClasses =
        "absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#5C5C52]/60 transition-all duration-150 pointer-events-none " +
        "peer-focus:top-2.5 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:text-[#34325d] " +
        "peer-[:not(:placeholder-shown)]:top-2.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:text-[#5C5C52]";

    const fieldClasses =
        "peer block w-full rounded-md border border-[#34325d]/15 bg-white px-3.5 pt-5 pb-2 text-sm text-[#34325d] " +
        "focus:border-[#34325d] focus:outline-none focus:ring-2 focus:ring-[#66639e]/40";

    return (
        <>
            {verifiedRedirectUrl && <VerifyEmailModal redirectUrl={verifiedRedirectUrl} />}

            <Head title="Create an account — DASFORMATION" >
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
            {/* <Head title="Create an account — DASFORMATION" /> */}

            <div className="min-h-screen w-full flex bg-[#fafaff]">
                {/* ---------- Left: brand / seal panel ---------- */}
                <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-linear-to-r from-[#1d1c35] to-[#0f0d2d] text-[#FAF7F0]">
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

                    <div className="relative z-10 flex flex-col justify-between h-full w-full px-12 py-14">
                        {/* Logo */}
                        <a href="/" className="flex items-center space-x-2 ">
                            <img src={Logo} className="w-24 rounded-md " />
                        </a>

                        <div className="flex flex-col gap-10">
                            <div className="flex flex-col items-center gap-6">
                                {/* <svg width="180" height="180" viewBox="0 0 220 220" fill="none">
                                    <circle cx="110" cy="110" r="104" stroke="#66639e" strokeWidth="1.5" strokeDasharray="2 6" />
                                    <circle cx="110" cy="110" r="86" stroke="#66639e" strokeWidth="1" />
                                    <circle cx="110" cy="110" r="70" fill="#34325d" stroke="#66639e" strokeWidth="1.5" />
                                    <text x="110" y="100" textAnchor="middle" fill="#FAF7F0" fontFamily="Syne" fontSize="13" fontWeight="700" letterSpacing="2">
                                        CAC
                                    </text>
                                    <text x="110" y="120" textAnchor="middle" fill="#66639e" fontFamily="DM Sans" fontSize="8" letterSpacing="1">
                                        ACCREDITED
                                    </text>
                                    <text x="110" y="134" textAnchor="middle" fill="#66639e" fontFamily="DM Sans" fontSize="8" letterSpacing="1">
                                        AGENT
                                    </text>
                                    <path d="M92 178 L92 214 L110 202 L128 214 L128 178" fill="#66639e" opacity="0.9" />
                                </svg> */}

                                <div className="text-center max-w-xs">
                                    <h2 className="font-[Syne] text-xl font-semibold leading-snug">
                                        Register your business in days, not weeks.
                                    </h2>
                                </div>
                            </div>

                            <ol className="space-y-4 text-sm text-[#FAF7F0]/80">
                                <li className="flex gap-3">
                                    <span className="font-[Syne] text-[#66639e] font-semibold">01</span>
                                    <span>Create your account and verify your email.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="font-[Syne] text-[#66639e] font-semibold">02</span>
                                    <span>Run a free CAC name availability search.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="font-[Syne] text-[#66639e] font-semibold">03</span>
                                    <span>Submit documents and track your filing status live.</span>
                                </li>
                            </ol>
                        </div>

                        <div className="flex items-center gap-6 text-xs text-[#FAF7F0]/60">
                            <span>Business Registration</span>
                            <span className="w-1 h-1 rounded-full bg-[#66639e]" />
                            <span>Post-Incorporation</span>
                            <span className="w-1 h-1 rounded-full bg-[#66639e]" />
                            <span>Compliance</span>
                        </div>
                    </div>
                </div>

                {/* ---------- Right: form panel ---------- */}
                <div className="flex-1 flex items-center justify-center px-6 py-12 sm:px-10">
                    <div className="w-full max-w-sm">
                        <div className="lg:hidden mb-10 font-[Syne] text-xl font-bold text-[#34325d]">
                            DAS<span className="text-[#66639e]">FORMATION</span>
                        </div>

                        <h1 className="font-[Syne] text-2xl font-bold text-[#34325d]">
                            Create your account
                        </h1>
                        <p className="mt-2 text-sm text-[#5C5C52]">
                            Start your business registration in minutes.
                        </p>

                        <Form 
                            {...store.form()}
                            resetOnSuccess={['password', 'password_confirmation']}
                            disableWhileProcessing
                            className="mt-8 space-y-5"
                        >
                           {({ processing, errors }) => (
                                <>
                                    <div className="relative">
                                        <input
                                            id="name"
                                            type="text"
                                            name="name"
                                            autoComplete="name"
                                            autoFocus
                                            placeholder=" "
                                            // value={data.name}
                                            // onChange={(e) => setData('name', e.target.value)}
                                            className={fieldClasses}
                                        />
                                        <label htmlFor="name" className={floatingLabelClasses}>
                                            Full name
                                        </label>
                                        {errors.name && <p className="mt-1.5 text-xs text-red-600">{errors.name}</p>}
                                    </div>

                                    <div className="relative">
                                        <input
                                            id="email"
                                            type="email"
                                            name="email"
                                            autoComplete="username"
                                            placeholder=" "
                                            // value={data.email}
                                            // onChange={(e) => setData('email', e.target.value)}
                                            className={fieldClasses}
                                        />
                                        <label htmlFor="email" className={floatingLabelClasses}>
                                            Email address
                                        </label>
                                        {errors.email && <p className="mt-1.5 text-xs text-red-600">{errors.email}</p>}
                                    </div>

                                    <div className="relative">
                                        <input
                                            id="phone"
                                            type="tel"
                                            name="phone"
                                            autoComplete="tel"
                                            placeholder=" "
                                            // value={data.phone}
                                            // onChange={(e) => setData('phone', e.target.value)}
                                            className={fieldClasses}
                                        />
                                        <label htmlFor="phone" className={floatingLabelClasses}>
                                            Phone number
                                        </label>
                                        {errors.phone && <p className="mt-1.5 text-xs text-red-600">{errors.phone}</p>}
                                    </div>

                                    <div className="relative">
                                        <input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            name="password"
                                            autoComplete="new-password"
                                            placeholder=" "
                                            // value={data.password}
                                            // onChange={(e) => setData('password', e.target.value)}
                                            className={fieldClasses + ' pr-14'}
                                        />
                                        <label htmlFor="password" className={floatingLabelClasses}>
                                            Password
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((v) => !v)}
                                            className="absolute inset-y-0 right-0 flex items-center px-3.5 text-xs text-[#5C5C52] hover:text-[#34325d]"
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        >
                                            <span className="text-gray-300">{showPassword ? <EyeIcon size={18} /> : <EyeOffIcon size={18} />}</span>
                                        </button>
                                        {errors.password && <p className="mt-1.5 text-xs text-red-600">{errors.password}</p>}
                                    </div>

                                    <div className="relative">
                                        <input
                                            id="password_confirmation"
                                            type={showConfirm ? 'text' : 'password'}
                                            autoComplete="new-password"
                                            placeholder=" "
                                            // value={data.password_confirmation}
                                            // onChange={(e) => setData('password_confirmation', e.target.value)}
                                            name="password_confirmation"
                                            className={fieldClasses + ' pr-14'}
                                        />
                                        <label htmlFor="password_confirmation" className={floatingLabelClasses}>
                                            Confirm password
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirm((v) => !v)}
                                            className="absolute inset-y-0 right-0 flex items-center px-3.5 text-xs text-[#5C5C52] hover:text-[#34325d]"
                                            aria-label={showConfirm ? 'Hide password' : 'Show password'}
                                        >
                                            <span className="text-gray-300">{showConfirm ? <EyeIcon size={18} /> : <EyeOffIcon size={18} />}</span>
                                        </button>
                                        {errors.password_confirmation && (
                                            <p className="mt-1.5 text-xs text-red-600">{errors.password_confirmation}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="flex items-start gap-2.5 text-sm text-[#5C5C52]">
                                            <input
                                                type="checkbox"
                                                // checked={data.terms}
                                                // onChange={(e) => setData('terms', e.target.checked)}
                                                name="terms"
                                                className="mt-0.5 rounded border-[#34325d]/25 text-[#34325d] focus:ring-[#66639e]/40"
                                            />
                                            <span>
                                                I agree to the{' '}
                                                <Link href="/terms" className="font-medium text-[#34325d] hover:text-[#66639e]">
                                                    Terms of Service
                                                </Link>{' '}
                                                and{' '}
                                                <Link href="/privacy" className="font-medium text-[#34325d] hover:text-[#66639e]">
                                                    Privacy Policy
                                                </Link>
                                            </span>
                                        </label>
                                        {errors.terms && <p className="mt-1.5 text-xs text-red-600">{errors.terms}</p>}
                                    </div>

                                    <button
                                        type="submit"
                                        // disabled={processing}
                                        className="w-full flex justify-center rounded-md items-center gap-2.5 bg-[#34325d] px-4 py-3 text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#34325d]/90 focus:outline-none focus:ring-2 focus:ring-[#66639e] focus:ring-offset-2 focus:ring-offset-[#FAF7F0] disabled:opacity-60"
                                    >
                                        {processing && <Spinner />}
                                        Create account
                                    </button>
                                </>
                           )} 
                        </Form>

                        <p className="mt-8 text-center text-sm text-[#5C5C52]">
                            Already have an account?{' '}
                            <Link href="/login" className="font-medium text-[#34325d] hover:text-[#66639e]">
                                Log in
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}