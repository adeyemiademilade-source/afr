import { useEffect, useRef, useState } from 'react';

const LazyLoader = () => {
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => { 
        const observer = new IntersectionObserver(([entry]) => { 
            if (entry.isIntersecting) {
                setIsLoading(false);
                observer.unobserve(entry.target);
            }
        });

        const target = document.getElementById('lazy-load-target');
        if (target) {
            observer.observe(target);
        }

        return () => {
            if (target) {
                observer.unobserve(target);
            }
        };
    }, []);

    return (
        <div id="lazy-load-target" className="min-h-screen flex items-center justify-center">
            {isLoading ? (
                <div className="text-gray-500 text-xl">Loading...</div>
            ) : (
                <div className="text-green-500 text-2xl font-bold">Content Loaded!</div>
            )}
        </div>
    );

}
