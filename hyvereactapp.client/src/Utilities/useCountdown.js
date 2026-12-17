import { useCallback, useEffect, useRef, useState } from 'react';

/*
  Resend countdown for verification codes.
    const [left, start] = useCountdown();
    start(60)            // after a code was sent (server's resendAfterSeconds)
    start(252)           // when the server says "too many codes" (retryAfterSeconds)
    left                 // seconds remaining, 0 = the button can be used
  Counts against the real clock, so it stays correct when the tab was in the background.
*/
export default function useCountdown(initialSeconds = 0) {
    const endRef = useRef(initialSeconds > 0 ? Date.now() + initialSeconds * 1000 : 0);
    const [left, setLeft] = useState(Math.max(0, Math.ceil(initialSeconds)));

    useEffect(() => {
        if (left <= 0) return undefined;
        const h = setInterval(() => {
            const s = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
            setLeft(s);
            if (s <= 0) clearInterval(h);
        }, 250);
        return () => clearInterval(h);
    }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps

    const start = useCallback((seconds) => {
        const s = Math.max(0, Math.ceil(Number(seconds) || 0));
        endRef.current = Date.now() + s * 1000;
        setLeft(s);
    }, []);

    return [left, start];
}

// 252 → "4:12", 3725 → "1:02:05"
export const formatCountdown = (sec) => {
    const s = Math.max(0, Math.ceil(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = String(s % 60).padStart(2, '0');
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};
