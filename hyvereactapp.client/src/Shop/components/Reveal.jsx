import { useEffect, useRef, useState } from 'react';

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Fades its content in when it scrolls into view.
export default function Reveal({ children, className = '' }) {
    const ref = useRef(null);
    const [visible, setVisible] = useState(prefersReducedMotion);

    useEffect(() => {
        const el = ref.current;
        if (!el || visible) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
        }, { threshold: 0.15 });
        observer.observe(el);
        return () => observer.disconnect();
    }, [visible]);

    return (
        <div ref={ref} className={`tw:transition-all tw:duration-700 tw:ease-out ${visible ? 'tw:translate-y-0 tw:opacity-100' : 'tw:translate-y-6 tw:opacity-0'} ${className}`}>
            {children}
        </div>
    );
}
