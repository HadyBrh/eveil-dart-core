import { Star } from 'lucide-react';

// ★★★★☆ — `value` can be 4.5 (half stars are filled partway). `size` in Tailwind units.
export default function Stars({ value = 0, className = 'tw:h-4 tw:w-4', label }) {
    return (
        <span className="tw:inline-flex tw:items-center tw:gap-0.5" role="img" aria-label={label ?? `${value} / 5`}>
            {[1, 2, 3, 4, 5].map((n) => {
                const fill = Math.max(0, Math.min(1, value - (n - 1)));
                return (
                    <span key={n} className="tw:relative tw:inline-block">
                        <Star className={`${className} tw:text-accent-muted`} strokeWidth={1.5} />
                        {fill > 0 && (
                            <span className="tw:absolute tw:inset-y-0 tw:start-0 tw:overflow-hidden" style={{ width: `${fill * 100}%` }}>
                                <Star className={`${className} tw:fill-accent tw:text-accent`} strokeWidth={1.5} />
                            </span>
                        )}
                    </span>
                );
            })}
        </span>
    );
}
