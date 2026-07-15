import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-18 items-center justify-center ">
                <AppLogoIcon className="rounded-lg" />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-tight font-semibold text-[#2f2b66]">
                    Formation
                </span>
            </div>
        </>
    );
}
