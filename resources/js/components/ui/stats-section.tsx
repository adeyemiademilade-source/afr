import StatsCounter from "./stats-counter";

type StatsSectionProps = {
    data?: {
        title: string;
        description: string;
        counter: {
            initialValue?: number
            plus?: boolean;
            stopAt?: number;
            incrementInterval?: number;
            countBy?: number;
        };
    }[];
}

export default function StatsSection({ data = [] }: StatsSectionProps) {
    return (
        <div className="grid gap-8 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 text-center">
            {data?.map((item, index) => (
                <div key={index} className="relative flex flex-col bg-clip-border rounded-xl bg-transparent text-gray-700 shadow-none">
                    <div className="p-6">
                        <h1 key={index} className="block antialiased tracking-normal font-sans font-semibold text-blue-500 mb-4 text-4xl lg:text-6xl"><StatsCounter {...item.counter} /></h1>
                        <h5 key={index} className="block antialiased tracking-normal font-sans text-xl font-semibold leading-snug text-blue-gray-900 mb-2">{item.title}</h5>
                        <p key={index} className="block antialiased font-sans text-base leading-relaxed text-inherit font-normal !text-gray-500">{item.description}</p>
                    </div>
                </div>
            ))}
        </div>
    )
}