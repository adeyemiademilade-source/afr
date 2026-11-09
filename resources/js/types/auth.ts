export type User = {
    id: number;
    name: string;
    email: string;
    role?: string;
    avatar?: string | null;
    username?: string | null;
    phone?: string | null;
    date_of_birth?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    nationality?: string | null;
    occupation?: string | null;
    email_verified_at: string | null;
    two_factor_enabled?: boolean;
    google_linked?: boolean;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

// Shared on every request — see App\Support\ProfileCompletion.
export type ProfileCompletion = {
    percent: number;
    completed: number;
    total: number;
    missing: { key: string; label: string }[];
};

export type Auth = {
    user: User;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
