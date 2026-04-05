import { Head, Link, usePage } from '@inertiajs/react';
import { dashboard, login, register } from '@/routes';
import ShuffleHero from '@/components/ui/ShuffleHero';
import Header2 from '@/components/ui/header2';
import StatsCounter from '@/components/ui/stats-counter';
import StatsSection from '@/components/ui/stats-section';

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Welcome">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
                    rel="stylesheet"
                />
            </Head>
            <div className="flex min-h-screen flex-col items-center bg-[#FDFDFC] p-6 text-[#1b1b18] lg:justify-center lg:p-8 dark:bg-[#0a0a0a]">
                <Header2 />
                <ShuffleHero />
                <section className='py-16 container'>
                    <div className="grid mb-10 text-center place-items-center">
                        <p className="block antialiased font-sans text-base leading-relaxed text-blue-500 mb-4 font-bold">-	Bridging the gap between innovators and investors</p>
                        <h1 className="block antialiased tracking-normal font-sans font-semibold text-blue-gray-900 mb-4 text-3xl lg:text-5xl">AFRITEX Initiative</h1>
                        <p className="block antialiased font-sans text-xl font-normal leading-relaxed text-inherit !text-gray-500"> We are a digital economy advancement platform driving innovation, skills development, policy dialogue and technology adoption across Nigeria and Africa.</p>
                    </div>
                    <StatsSection data={[{
                        title: "Title 1",
                        description: "Description 1",
                        counter: {
                            initialValue: 50,
                            plus: true,
                            stopAt: 500,
                            incrementInterval: 50
                        }
                    }, {
                        title: "Title 2",
                        description: "Description 2",
                        counter: {
                            initialValue: 100,
                            plus: true,
                            stopAt: 1000,
                            incrementInterval: 30,
                            countBy: 10
                        }
                    }]} />
                </section>
                <div className="hidden h-14.5 lg:block"></div>
            </div>
        </>
    );
}
