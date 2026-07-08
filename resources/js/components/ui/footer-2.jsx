import { FacebookIcon } from "lucide-react";

export default function Footer() {
    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap');
            
                * {
                    font-family: 'Poppins', sans-serif;
                }
            `}</style>
            
            <footer className="relative flex flex-wrap justify-center lg:justify-between overflow-hidden gap-10 md:gap-20 py-16 px-6 md:px-16 lg:px-24 xl:px-32 text-[13px] text-slate-400 bg-linear-to-r from-sky-800 via-sky-900 to-fuchsia-950 z-20 ">
                <div className="flex flex-wrap items-start gap-10 md:gap-[60px] xl:gap-[140px]">
                    
                    <div>
                        <p className="text-slate-100 font-semibold">Who We Are</p>
                        <ul className="mt-2 space-y-2">
                            <li><a href="#" className="hover:text-indigo-600 transition">Home</a></li>
                            <li><a href="#about" className="hover:text-indigo-600 transition">About</a></li>
                            <li><a href="#mission" className="hover:text-indigo-600 transition">Misson/Vision</a></li>
                            <li><a href="#target" className="hover:text-indigo-600 transition">Target Audience</a></li>
                            <li><a href="#highlight" className="hover:text-indigo-600 transition">Highlight</a></li>
                        </ul>
                    </div>
                    <div>
                        <p className="text-slate-100 font-semibold">Events</p>
                        <ul className="mt-2 space-y-2">
                            <li><a href="#edtech" className="hover:text-indigo-600 transition">EdTech Summit</a></li>
                            <li><a href="#smartcities" className="hover:text-indigo-600 transition">Smart Cities Summit</a></li>
                            <li><a href="#afritex" className="hover:text-indigo-600 transition">Afritex <span className="text-xs text-white bg-blue-600 rounded-md ml-2 px-2 py-1">Next Event</span></a></li>
                            <li><a href="#gallery" className="hover:text-indigo-600 transition">Event Gallery</a></li>
                            <li><a href="#sponsors" className="hover:text-indigo-600 transition">Past Sponsors</a></li>
                        </ul>
                    </div>
                    <div>
                        <p className="text-slate-100 font-semibold">Legal</p>
                        <ul className="mt-2 space-y-2">
                            <li><a href="#" className="hover:text-indigo-600 transition">Privacy</a></li>
                            <li><a href="#" className="hover:text-indigo-600 transition">Terms</a></li>
                        </ul>
                    </div>
                </div>
                <div className="flex flex-col max-md:items-center max-md:text-center gap-2 items-end">
                    <p className="max-w-60 md:text-right">AFRITEX is committed to promoting a digital economy and sustainable development for Nigeria and Africa at large. </p>
                    <div className="flex items-center gap-4 mt-3">
                        
                        <a href="https://www.linkedin.com/company/" target="_blank" rel="noreferrer">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-linkedin size-5 hover:text-indigo-500" aria-hidden="true">
                                <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path>
                                <rect width="4" height="12" x="2" y="9"></rect>
                                <circle cx="4" cy="4" r="2"></circle>
                            </svg>
                        </a>
                        
                        <a href="https://www.youtube.com/" target="_blank" rel="noreferrer">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide size-6 hover:text-indigo-500" aria-hidden="true">
                                <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17">
                                </path>
                                <path d="m10 15 5-3-5-3z"></path>
                            </svg>
                        </a>
                        <a href="https://www.facebook.com/" target="_blank" rel="noreferrer">
                            <FacebookIcon className="size-5 hover:text-indigo-500" aria-hidden="true" />
                        </a>
                        <a href="https://www.twitter.com/" target="_blank" rel="noreferrer">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide size-4 hover:text-indigo-500" aria-hidden="true">
                                <title>X</title>
                                <path d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z"/>
                            </svg>
                        </a>
                        
                        
                        
                    </div>
                    <p className="mt-3 text-center">© 2026 <a href="/">Afritex Initiative</a> | Built by: <a href="/" className="font-black">DASTech</a></p>
                </div>
            </footer>

     
     
   
        </>
    );
};