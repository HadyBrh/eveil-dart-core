import { useEffect, useState } from 'react';

const STORAGE_KEY = 'eveildart-splash-seen';

// The logo animation shown once per visit (sessionStorage = forgotten when the tab closes).
const alreadySeen = () => {
    try { return !!sessionStorage.getItem(STORAGE_KEY); } catch { return true; }
};

export default function SplashScreen() {
    const [mounted, setMounted] = useState(() => !alreadySeen());
    const [fadeOut, setFadeOut] = useState(false);

    useEffect(() => {
        if (!mounted) return;
        try { sessionStorage.setItem(STORAGE_KEY, '1'); } catch { /* private mode */ }
        const fadeTimer = setTimeout(() => setFadeOut(true), 1300);
        const removeTimer = setTimeout(() => setMounted(false), 1700);
        return () => { clearTimeout(fadeTimer); clearTimeout(removeTimer); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (!mounted) return null;

    return (
        <div className={`tw:fixed tw:inset-0 tw:z-[100] tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-4 tw:bg-background tw:transition-opacity tw:duration-500 ${fadeOut ? 'tw:opacity-0' : 'tw:opacity-100'}`}>
            <img src="/logo.png" alt="Eveil d'Art" width={200} height={188} className="tw:h-28 tw:w-auto tw:animate-splash-logo" />
            <div className="tw:h-0.5 tw:w-28 tw:overflow-hidden tw:rounded-full tw:bg-accent-muted/40">
                <div className="tw:h-full tw:animate-splash-bar tw:bg-accent" />
            </div>
        </div>
    );
}
