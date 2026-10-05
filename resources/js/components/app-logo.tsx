import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    return (
        <>
            {/* Fixed 32px tile in every state — the rail's icon column is
                32px wide, so the logo never changes size or position when
                the sidebar expands. */}
            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                <AppLogoIcon className="h-full w-full object-contain" />
            </div>
            <div className="grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-tight font-semibold text-[#2f2b66]">
                    Formation
                </span>
            </div>
        </>
    );
}
