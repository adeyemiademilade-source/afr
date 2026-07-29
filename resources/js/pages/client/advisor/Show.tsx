import { Head } from '@inertiajs/react';

export default function Show({ advisor }: { advisor: any }) {
    if (!advisor) {
        return (
            <>
                <Head title="My Advisor" />
                <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 text-[14px] text-[#0A1F1C]/60">
                    No advisor has been assigned to your account yet.
                </div>
            </>
        );
    }

    return (
        <>
            <Head title="My Advisor" />

            <div className="mb-4 flex items-center justify-between">
                <h1 className="text-[16px] font-semibold">{advisor.name}</h1>
                {advisor.title && (
                    <span className="rounded-lg bg-[#0A1F1C]/[0.04] px-3 py-1 text-[12.5px] font-semibold">
                        {advisor.title}
                    </span>
                )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
                    <h2 className="mb-2 text-[13px] font-semibold text-[#0A1F1C]/50">Advisor</h2>
                    <div className="flex items-center gap-3">
                        {advisor.photo_url && (
                            <img src={advisor.photo_url} className="h-12 w-12 rounded-full object-cover" />
                        )}
                        <div>
                            <p className="text-[14px] font-medium">{advisor.name}</p>
                            <p className="text-[12.5px] text-[#0A1F1C]/50">{advisor.title}</p>
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
                    <h2 className="mb-2 text-[13px] font-semibold text-[#0A1F1C]/50">Contact</h2>
                    <p className="text-[14px]">{advisor.email}</p>
                    <p className="text-[14px]">{advisor.phone}</p>
                </div>

                {advisor.bio && (
                    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 sm:col-span-2">
                        <h2 className="mb-2 text-[13px] font-semibold text-[#0A1F1C]/50">About</h2>
                        <p className="text-[13.5px] text-[#0A1F1C]/70">{advisor.bio}</p>
                    </div>
                )}
            </div>
        </>
    );
}