import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Backdrop from '@mui/material/Backdrop';
import CircularProgress from '@mui/material/CircularProgress';
import { subscribeBusy } from '../Services/busy';

const SHOW_AFTER = 250; // quick actions finish before this → no flash
const MIN_SHOWN = 300;  // once shown, stay long enough not to flicker

/** Blocks the screen while an action is running (see Services/busy.js). Sits above dialogs, below toasts. */
export default function BusyOverlay() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const showTimer = useRef(null);
    const shownAt = useRef(0);

    const wasBusy = useRef(false);

    useEffect(() => subscribeBusy((n) => {
        const busy = n > 0;
        if (busy === wasBusy.current) return; // only react to idle ↔ busy
        wasBusy.current = busy;
        clearTimeout(showTimer.current);
        if (busy) {
            showTimer.current = setTimeout(() => { shownAt.current = Date.now(); setOpen(true); }, SHOW_AFTER);
        } else {
            const wait = Math.max(0, MIN_SHOWN - (Date.now() - shownAt.current));
            showTimer.current = setTimeout(() => setOpen(false), wait);
        }
    }), []);

    useEffect(() => () => clearTimeout(showTimer.current), []);

    return (
        <Backdrop
            open={open}
            transitionDuration={150}
            sx={{ zIndex: 1700, backgroundColor: 'rgba(24, 24, 27, .25)' }}
            role="progressbar"
            aria-busy={open}
            aria-label={t('WORKING', 'Working…')}
        >
            <div style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', borderRadius: 10,
                background: '#18181b', color: '#fafafa', border: '1px solid #27272a', boxShadow: '0 10px 30px rgba(0,0,0,.25)',
            }}>
                <CircularProgress color="inherit" size={20} thickness={5} />
                <span style={{ fontSize: 13.5, fontWeight: 500 }}>{t('WORKING', 'Working…')}</span>
            </div>
        </Backdrop>
    );
}
