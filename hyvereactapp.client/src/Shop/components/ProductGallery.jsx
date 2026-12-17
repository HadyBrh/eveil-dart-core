import { useState } from 'react';
import { small } from '../lib/images';

// Big photo + row of thumbnails underneath.
export default function ProductGallery({ images, name }) {
    const [activeIndex, setActiveIndex] = useState(0);
    const active = images?.[activeIndex];

    if (!active) return null;

    return (
        <div className="tw:flex tw:flex-col tw:gap-3">
            <div className="tw:relative tw:aspect-[4/5] tw:w-full tw:overflow-hidden tw:rounded-lg tw:bg-surface">
                <img src={active.url} alt={active.alt || name} className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover" />
            </div>

            {images.length > 1 && (
                <div className="tw:flex tw:gap-2 tw:overflow-x-auto tw:pb-1">
                    {images.map((image, index) => (
                        <button
                            key={image.url}
                            type="button"
                            onClick={() => setActiveIndex(index)}
                            aria-label={`Show photo ${index + 1} of ${images.length}`}
                            aria-current={index === activeIndex}
                            className={`tw:relative tw:h-16 tw:w-16 tw:shrink-0 tw:overflow-hidden tw:rounded-md tw:ring-2 tw:transition ${index === activeIndex ? 'tw:ring-accent' : 'tw:ring-transparent tw:hover:ring-accent-muted'}`}
                        >
                            <img src={small(image.url)} alt="" loading="lazy" className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
