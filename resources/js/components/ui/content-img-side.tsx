import { ReactElement } from "react";

type ContentImgSideProps = {
    title: string;
    description: string;
    imgSrc: string;
    reverse?: boolean;
    imgAlt?: string;
    data?: {
        buttonText?: string;
        buttonLink?: string;
        followUsText?: string
        FacebookIcon?: ReactElement;
        FacebookLink?: string;
        InstagramIcon?: ReactElement;
        InstagramLink?: string;
        TwitterIcon?: ReactElement;
        TwitterLink?: string;
        YoutubeIcon?: ReactElement;
        YoutubeLink?: string;
    };
}

const TwitterIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5">
        <path d="M24,4.6c-0.9,0.4-1.8,0.7-2.8,0.8c1-0.6,1.8-1.6,2.2-2.7c-1,0.6-2,1-3.1,1.2c-0.9-1-2.2-1.6-3.6-1.6 c-2.7,0-4.9,2.2-4.9,4.9c0,0.4,0,0.8,0.1,1.1C7.7,8.1,4.1,6.1,1.7,3.1C1.2,3.9,1,4.7,1,5.6c0,1.7,0.9,3.2,2.2,4.1 C2.4,9.7,1.6,9.5,1,9.1c0,0,0,0,0,0.1c0,2.4,1.7,4.4,3.9,4.8c-0.4,0.1-0.8,0.2-1.3,0.2c-0.3,0-0.6,0-0.9-0.1c0.6,2,2.4,3.4,4.6,3.4 c-1.7,1.3-3.8,2.1-6.1,2.1c-0.4,0-0.8,0-1.2-0.1c2.2,1.4,4.8,2.2,7.5,2.2c9.1,0,14-7.5,14-14c0-0.2,0-0.4,0-0.6 C22.5,6.4,23.3,5.5,24,4.6z" />
    </svg>
);

const YoutubeIcon = () => (
    <svg viewBox="0 0 30 30" fill="currentColor" className="h-6">
        <circle cx="15" cy="15" r="4" />
        <path d="M19.999,3h-10C6.14,3,3,6.141,3,10.001v10C3,23.86,6.141,27,10.001,27h10C23.86,27,27,23.859,27,19.999v-10   C27,6.14,23.859,3,19.999,3z M15,21c-3.309,0-6-2.691-6-6s2.691-6,6-6s6,2.691,6,6S18.309,21,15,21z M22,9c-0.552,0-1-0.448-1-1   c0-0.552,0.448-1,1-1s1,0.448,1,1C23,8.552,22.552,9,22,9z" />
    </svg>
);

const FacebookIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5">
        <path d="M22,0H2C0.895,0,0,0.895,0,2v20c0,1.105,0.895,2,2,2h11v-9h-3v-4h3V8.413c0-3.1,1.893-4.788,4.659-4.788 c1.325,0,2.463,0.099,2.795,0.143v3.24l-1.918,0.001c-1.504,0-1.795,0.715-1.795,1.763V11h4.44l-1,4h-3.44v9H22c1.105,0,2-0.895,2-2 V2C24,0.895,23.105,0,22,0z" />
    </svg>
);

const InstagramIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5">
        <path d="M22,0H2C0.895,0,0,0.895,0,2v20c0,1.105,0.895,2,2,2h11v-9h-3v-4h3V8.413c0-3.1,1.893-4.788,4.659-4.788 c1.325,0,2.463,0.099,2.795,0.143v3.24l-1.918,0.001c-1.504,0-1.795,0.715-1.795,1.763V11h4.44l-1,4h-3.44v9H22c1.105,0,2-0.895,2-2 V2C24,0.895,23.105,0,22,0z" />
    </svg>
);



export default function ContentImgSide({ title, description, imgSrc, reverse = false, imgAlt = "Image description", data = {} }: ContentImgSideProps) {
    return (
        <div className={`flex flex-col ${reverse ? 'lg:flex-row-reverse' : 'lg:flex-row'} items-center gap-10`}>
            <div className="w-full max-w-xl px-4 mx-auto md:px-0 lg:px-8 lg:py-20 lg:max-w-screen-xl">
                <div className="mb-0 lg:max-w-lg lg:pr-8 xl:pr-6">
                    <h2 className="mb-5 font-sans text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl sm:leading-none md:text-center">
                        {title}
                    </h2>
                    <p className="mb-5 text-base text-gray-700 md:text-lg md:text-center">
                        {description}
                    </p>
                    <div className="mb-10 text-center md:mb-16 lg:mb-20">
                        <a href={data?.buttonLink || "/"} className="inline-flex items-center justify-center w-full h-12 px-6 font-medium tracking-wide text-white transition duration-200 rounded shadow-md md:w-auto bg-deep-purple-accent-400 hover:bg-deep-purple-accent-700 focus:shadow-outline focus:outline-none"> 
                            {data?.buttonText || "Learn more"}
                        </a>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="mb-2 text-sm text-gray-600 md:mb-2">{data?.followUsText || "Follow us"}</div>
                        <div className="flex items-center space-x-4">
                            <div className="flex items-center">
                                <a href={data?.TwitterLink || "/"} className="text-gray-600 transition-colors duration-300 hover:text-deep-purple-accent-400">          
                                    {data?.TwitterIcon || <TwitterIcon />}
                                </a>
                            </div>
                            <div className="flex items-center">
                                <a href={data?.InstagramLink || "/"} className="text-gray-600 transition-colors duration-300 hover:text-deep-purple-accent-400">          
                                    {data?.InstagramIcon || <InstagramIcon />}
                                </a>
                            </div>
                            <div className="flex items-center">
                                <a href={data?.FacebookLink || "/"} className="text-gray-600 transition-colors duration-300 hover:text-deep-purple-accent-400">          
                                    {data?.FacebookIcon || <FacebookIcon />}
                                </a>
                            </div>
                            <div className="flex items-center">
                                <a href={data?.YoutubeLink || "/"} className="text-gray-600 transition-colors duration-300 hover:text-deep-purple-accent-400">          
                                    {data?.YoutubeIcon || <YoutubeIcon />}
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div>
                <img
                    className="object-cover w-full h-56 rounded shadow-lg sm:h-96"
                    src="https://images.pexels.com/photos/927022/pexels-photo-927022.jpeg?auto=compress&amp;cs=tinysrgb&amp;dpr=3&amp;h=750&amp;w=1260"
                    alt=""
                />
            </div>
        </div>

    )
}


