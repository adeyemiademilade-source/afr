import { motion, useScroll, useTransform } from "motion/react"
import React, { useRef, useState } from "react"
import Modal from "./modal"

export default function GalleryScrollHorizontal({ items, title = React.createElement("div") }) {
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [selectedItem, setSelectedItem] = useState(null)

    const containerRef = useRef(null)
    const { scrollYProgress } = useScroll({
        target: containerRef,
        offset: ["start start", "end end"],
    })

    //console.log(items);

    // Move from first item centered to last item centered
    const totalDistance = (items.length - 1) * (ITEM_WIDTH + GAP)
    const x = useTransform(scrollYProgress, [0, 0.5], [0, -totalDistance])

    return (
        <>
            <div id="gallery-scroll-horizontal" className="relative bg-indigo-950">
                {title }
                
                <div ref={containerRef} className="gallery-scroll-container hidden md:block">
                    <div className="gallery-sticky-wrapper">
                        <motion.div className="gallery " style={{ x }}>
                            {items.map((item) => (
                                //console.log(item.image),
                                <div
                                    key={item.id}
                                    onClick={() => {
                                        setIsModalOpen(true);
                                        setSelectedItem(item);
                                    }}
                                    className="gallery-item shadow-2xl shadow-gray-900 hover:border-4 hover:border-gray-300/50 transition-all"
                                    style={
                                        {
                                            "--item-color": item.color,
                                            "--item-image": `url(${item.image.cover})`,
                                            "lazy": "true",
                                            "cursor": "pointer",
                                        } 
                                    }
                                >
                                    <div className="absolute top-3 left-3 rounded-full bg-white text-gray-950 text-lg flex justify-center items-center w-9 h-9">
                                        { item.image.gallery.length }
                                    </div>
                                    <div className="gallery-item-content bg-blue-950">
                                        
                                        <span className="gallery-item-number">{item.year}</span>
                                        <h2>{item.label}</h2>
                                    </div>
                                </div>
                            ))}
                        </motion.div>
                        
                    </div>
                </div>
                <div className="relative md:hidden">
                    <div className="flex gap-4 overflow-x-auto py-4 px-2">
                        {items.map((item) => (
                            <div key={item.id} className="relative shrink-0 w-72 h-72 rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${item.image.cover})` }} onClick={() => {
                                setIsModalOpen(true);
                                setSelectedItem(item);
                            }}>
                                <div className="absolute top-3 left-3 rounded-full bg-white text-gray-950 text-lg flex justify-center items-center w-9 h-9">
                                    { item.image.gallery.length }
                                </div>
                                <div className="absolute bottom-0 left-0 right-0 bg-blue-950 p-4">
                                    <span className="text-sm text-gray-300">{item.year}</span> 
                                    <h2 className="text-md sm:text-lg font-semibold text-white">{item.label}</h2>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <section className="gallery-outro-section h-[50vh] sm:h-screen">
                    <p className="big"></p>
                </section>

                <StyleSheet />
                
            </div>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} >
                <div className="p-2 sm:p-4 text-gray-800">
                    <h2 className="text-md sm:text-2xl font-bold mb-4  ">{selectedItem?.label}</h2>
                    {selectedItem?.image?.gallery && (
                        <div className="mt-2 sm:mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 overflow-auto max-h-[80vh]">
                            {selectedItem.image.gallery.map((img, index) => (
                                <img 
                                    onClick={() => window.open(img, "_blank")} 
                                    key={index} 
                                    src={img} 
                                    loading="lazy" 
                                    alt={selectedItem.label} 
                                    className="w-full h-full object-cover hover:sepia-90 mb-4 rounded-md hover:scale-98 transition-transform" 
                                />
                            ))}
                        </div>
                    )}
                </div>
            </Modal>
        </>
    )
}

/**
 * ==============   Styles   ================
 */

function StyleSheet() {
    return (
        <style>{`
            
            #gallery-scroll-horizontal {
                
            }

            .intro-section {
                height: 100vh;
                display: flex;
                flex-direction: column;
                justify-content: flex-end;
                align-items: center;
                text-align: center;
                padding-bottom: 20px;
            }

            .intro-section h1 {
                font-size: clamp(36px, 8vw, 72px);
                color: #f5f5f5;
                margin: 0;
                text-transform: uppercase;
            }

            .gallery-scroll-container {
                height: 0;
                position: relative;
            }

            .gallery-sticky-wrapper {
                position: sticky;
                top: 0;
                height: 80vh;
                width: 400px;
                margin: 0 auto;
                align-items: center;
                justify-content: flex-start;
                overflow: visible;
            }

            .gallery {
                display: flex;
                gap: 10px;
                will-change: transform;
            }

            .gallery-item {
                flex-shrink: 0;
                width: 400px;
                height: 400px;
                border-radius: 12px;
                position: relative;
                overflow: hidden;
                background-image: var(--item-image);
                background-size: 100%;
                background-position: start center;
                background-repeat: no-repeat;
            }

            .gallery-item::before {
                content: "";
                position: absolute;
                
                
                
                mix-blend-mode: multiply;
            }

            .gallery-item-content {
                position: absolute;                
                padding: 30px;
                left: 0;
                right: 0;
                bottom: 0;
                z-index: 1;
            }

            .gallery-item-number {
                font-size: 14px;
                color: var(--item-color);
                display: block;
                margin-bottom: 8px;
            }

            .gallery-item h2 {
                font-size: 16px;
                font-weight: 600;
                color: #f5f5f5;
                margin: 0;
            }

            .gallery-outro-section {
                display: flex;
                justify-content: center;
                align-items: center;
            }

            @media (max-width: 600px) {
                .gallery-sticky-wrapper {
                    width: 280px;
                }

                .gallery {
                    gap: 15px;
                }

                .gallery-item {
                    width: 280px;
                    height: 350px;
                }
            }

            @media (prefers-reduced-motion: reduce) {
                .gallery {
                    transform: none !important;
                }
                .gallery-scroll-container {
                    height: auto;
                }
                .gallery-sticky-wrapper {
                    position: relative;
                    height: auto;
                    width: 100%;
                    overflow-x: auto;
                    padding: 50px 0;
                }
            }
        `}</style>
    )
}

/**
 * ==============   Data   ================
 */

const ITEM_WIDTH = 400
const GAP = 30
