// Shared helpers for the admin CAC name searches page and its settings modal.

export const PROVIDERS = ["prembly", "mono", "interswitch", "vas_premium"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const providerLabel = (provider: string | null | undefined) =>
  provider === "vas_premium" ? "VAS Premium" : provider ? provider.charAt(0).toUpperCase() + provider.slice(1) : "—";

export const naira = (n: number) =>
  `₦${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
