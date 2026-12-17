// Decorative tree-ring circles behind some sections.
const RADII = [16, 34, 52, 70, 88, 106, 124, 142, 160];

export default function WoodRings({ className = '' }) {
    return (
        <svg viewBox="0 0 320 320" className={className} aria-hidden="true" focusable="false">
            {RADII.map((r, i) => (
                <circle key={r} cx="160" cy="160" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" opacity={0.55 - i * 0.055} />
            ))}
        </svg>
    );
}
