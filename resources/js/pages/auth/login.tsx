import { Head, Link, Form } from '@inertiajs/react';
import { useState } from 'react';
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

/**
 * DASFORMATION — Login
 * Design system: forest green (#34325d) + gold (#34325d) on warm cream (#FAF7F0)
 * Type: Syne (display) / DM Sans (body)
 *
 * Signature element: the left panel renders a "certificate seal" motif —
 * concentric rings + a registration ribbon — echoing the CAC accreditation
 * mark used across the DASFORMATION homepage, so the login screen still
 * feels like part of a business-registration product rather than a
 * generic auth template.
 */

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister: boolean;
};

export default function Login({ status, canResetPassword, canRegister } : Props) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e) => {
        e.preventDefault();
        post('/login', {
            onFinish: () => reset('password'),
        });
    };

    const floatingLabelClasses =
        "absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#5C5C52]/60 transition-all duration-150 pointer-events-none " +
        "peer-focus:top-2.5 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:text-[#34325d] " +
        "peer-[:not(:placeholder-shown)]:top-2.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:text-[#5C5C52]";

    const fieldClasses =
        "peer block w-full rounded-md border border-[#34325d]/15 bg-white px-3.5 pt-5 pb-2 text-sm text-[#34325d] " +
        "focus:border-[#34325d] focus:outline-none focus:ring-2 focus:ring-[#34325d]/40";


    return (
        <>
            <Head title="Log in — DASFORMATION" >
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

            <div className="min-h-screen w-full flex bg-[#fafaff] font-[DM_Sans]">
                {/* ---------- Left: brand / seal panel ---------- */}
                <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-linear-to-r from-[#1d1c35] to-[#0f0d2d] text-[#fafaff]">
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

                    <div className="relative z-10 flex flex-col justify-between h-full w-full px-12 py-14">
                        {/* Logo */}
                        <a href="/" className="flex items-center space-x-2 ">
                            <img src={Logo} className="w-24 rounded-md " />
                        </a>

                        {/* Seal / ribbon signature element */}
                        <div className="flex flex-col items-center gap-8">
                           

                            <div className="text-center max-w-xs">
                                <h2 className="font-[Syne] text-xl font-semibold leading-snug">
                                    Every filing, one dashboard.
                                </h2>
                                <p className="mt-3 text-sm text-[#FAF7F0]/70 leading-relaxed">
                                    Track your CAC registration, manage compliance documents, and pay filing
                                    fees — all in one place, built for Nigerian founders.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-6 text-xs text-[#FAF7F0]/60">
                            <span>Business Registration</span>
                            <span className="w-1 h-1 rounded-full bg-[#34325d]" />
                            <span>Post-Incorporation</span>
                            <span className="w-1 h-1 rounded-full bg-[#34325d]" />
                            <span>Compliance</span>
                        </div>
                    </div>
                </div>

                {/* ---------- Right: form panel ---------- */}
                <div className="flex-1 flex items-center justify-center px-6 py-12 sm:px-10">
                    <div className="w-full max-w-sm">
                        <div className="lg:hidden mb-10 font-[Syne] text-xl font-bold text-[#34325d]">
                            DAS<span className="text-[#34325d]">FORMATION</span>
                        </div>

                        <h1 className="font-[Syne] text-2xl font-bold text-[#66639e]">
                            Welcome back
                        </h1>
                        <p className="mt-2 text-sm text-[#5C5C52]">
                            Log in to continue your business registration.
                        </p>

                        {status && (
                            <div className="mt-6 rounded-md border border-[#34325d]/40 bg-[#34325d]/10 px-4 py-3 text-sm text-[#34325d]">
                                {status}
                            </div>
                        )}

                        <Form 
                            {...store.form()}
                            resetOnSuccess={['password']}
                            // onSubmit={submit} 
                            className="mt-8 space-y-5"
                        >
                            {({ processing, errors }) => (
                                <>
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
                                            // value={data.email}
                                            // onChange={(e) => setData('email', e.target.value)}
                                            className={fieldClasses}
                                        />
                                        <label htmlFor="email" className={floatingLabelClasses}>
                                            Email address
                                        </label>
                                        {errors.email && (
                                            <p className="mt-1.5 text-xs text-red-600">{errors.email}</p>
                                        )}
                                    </div>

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
                                                <span className="text-gray-300">{showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}</span>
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

                                    <label className="flex items-center gap-2 text-sm text-[#5C5C52]">
                                        <input
                                            type="checkbox"
                                            name="remember"
                                            tabIndex={3}
                                            // checked={data.remember}
                                            // onChange={(e) => setData('remember', e.target.checked)}
                                            className="rounded border-[#34325d]/25 text-[#34325d] focus:ring-[#34325d]/40"
                                        />
                                        Keep me signed in
                                    </label>

                                    <button
                                        type="submit"
                                        disabled={processing}
                                        tabIndex={4}
                                        data-test="login-button"
                                        className="w-full flex justify-center rounded-md items-center gap-2.5 bg-[#34325d] px-4 py-3 text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#34325d]/90 focus:outline-none focus:ring-2 focus:ring-[#66639e] focus:ring-offset-2 focus:ring-offset-[#FAF7F0] disabled:opacity-60"
                                    >
                                        {processing && <Spinner /> }
                                        Log in
                                    </button>

                                    {canRegister && (
                                        <p className="mt-8 text-center text-sm text-[#5C5C52]">
                                            New to DASformation?{' '}
                                            <Link href="/register" className="font-medium text-[#34325d] hover:text-[#34325d]" tabIndex={6}>
                                                Start your registration
                                            </Link>
                                        </p>
                                    )}
                                </>

                            )}
                            
                            
                        </Form>

                        {status && (
                            <div className="mt-6 rounded-md border border-[#34325d]/40 bg-[#34325d]/10 px-4 py-3 text-sm text-[#34325d]">
                                {status}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
