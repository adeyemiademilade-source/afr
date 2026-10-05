import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import Logo from '../../assets/img/logo.jpg';

/**
 * Shared frame for the secondary auth screens (forgot/reset password,
 * verify email, two-factor challenge, confirm password): logo, an
 * admin-editable heading + description, then the form. Same palette as
 * the login/register pages. auth-layout.tsx renders bare children, so
 * without this the heading/description copy managed in Admin > Website
 * Pages would never appear on screen.
 */
export default function AuthPageShell({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-h-svh w-full items-center justify-center bg-[#fafaff] px-4 py-10 sm:px-8">
            <div className="w-full max-w-sm">
                <Link href="/" className="mb-8 inline-block focus:outline-none">
                    <img src={Logo} alt="DASFORMATION Logo" className="w-16 rounded-md shadow-sm" />
                </Link>

                <h1 className="font-[Syne] text-2xl font-bold text-[#34325d] sm:text-3xl">{title}</h1>
                {description && <p className="mt-2 mb-6 text-xs text-[#5C5C52] sm:text-sm">{description}</p>}

                {children}
            </div>
        </div>
    );
}
