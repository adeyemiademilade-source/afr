import React from 'react';
import { motion } from 'motion/react';
//import Microlink from '@microlink/react';

const NewsMedia = () => (
    <div className="z-10 relative shadow-2xl pt-12 bg-white -mt-20">
        <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="px-4 py-0 mx-auto max-w-full md:max-w-xl md:px-0 lg:px-0 lg:py-0 skew-y-3"
        >
            <h2 className="text-2xl sm:text-3xl font-bold text-center mb-8">Media Reportage</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <div>

                </div>
            </div>
        </motion.div>
    </div>
);

export default NewsMedia;