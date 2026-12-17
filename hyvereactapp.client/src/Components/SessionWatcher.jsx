import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, LinearProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { Clock as LuClock, ShieldCheck as LuShieldCheck } from 'lucide-react';
import { announceSignedOut, broadcast, clearReason, goToLogin, lastUserInput, onAuthMessage } from '../Services/authSession';
import { formatCountdown } from '../Utilities/useCountdown';
import './SessionWatcher.css';

/*
  Keeps the website session honest, like bank / Google sites:
   • the person is using the page (typing a long form counts too) → the session is kept alive;
   • nobody touched any tab for a while → "You'll be signed out in 0:59" with Stay signed in / Sign out;
   • at the hard limit (Auth:Web:AbsoluteMinutes) → "Your session ends in …" (can't be extended).
  The server decides (Helpers/Sessions.cs); this only warns in time and follows it. All tabs agree.
*/
const TICK_MS = 1000;
const KEEPALIVE_MS = 120000;  // typing without requests → tell the server at most every 2 minutes
const SLACK_S = 60;           // the server writes activity at most once a minute

export default function SessionWatcher() {
    const { t } = useTranslation();
    const [info, setInfo] = useState(null);           // { idleAt, absAt, warning, idleTotal }
    const [left, setLeft] = useState(null);           // seconds until sign-out (dialog open when ≤ warning)
    const [kind, setKind] = useState(null);           // 'idle' | 'absolute'
    const [busy, setBusy] = useState(false);
    const lastPing = useRef(Date.now());
    const syncing = useRef(false);

    // read the session's real remaining time (doesn't count as activity)
    const sync = useCallback(async () => {
        if (syncing.current) return null;
        syncing.current = true;
        try {
            const res = await axios.get('/api/Auth/Session', { background: true });
            const d = res.data || {};
            const now = Date.now();
            const next = {
                idleAt: now + (d.idleExpiresInSeconds ?? 0) * 1000,
                absAt: now + (d.absoluteExpiresInSeconds ?? 0) * 1000,
                warning: d.warningSeconds ?? 60,
                idleTotal: (d.idleMinutes ?? 1440) * 60,
            };
            setInfo(next);
            return next;
        } catch (e) {
            if (e?.response?.status === 401) {
                const code = e.response?.data?.code;
                broadcast({ type: 'signed-out', reason: code || 'SESSION_ENDED' });
                goToLogin(code || 'SESSION_ENDED');
            }
            return null;
        } finally { syncing.current = false; }
    }, []);

    const ping = useCallback(async () => {
        lastPing.current = Date.now();
        try {
            await axios.post('/api/Auth/Session/Ping', {});
            const next = await sync();
            if (next) broadcast({ type: 'extended' });
            return next;
        } catch { return null; }
    }, [sync]);

    // signed in (this layout only renders then) → the last "why you were signed out" is done
    useEffect(() => { clearReason(); sync(); }, [sync]);

    // other tabs: a real request / ping happened → resync; "signed out" is handled in authSession
    useEffect(() => onAuthMessage((m) => {
        if (m?.type === 'active' || m?.type === 'extended') sync();
    }), [sync]);

    // own requests (not background) → the server extended the idle time (≈ now + idle − slack)
    useEffect(() => {
        const id = axios.interceptors.response.use((res) => {
            if (!res?.config?.headers?.['X-Background'] && !String(res?.config?.url || '').includes('/api/Auth/Session')) {
                setInfo((i) => (i ? { ...i, idleAt: Math.min(i.absAt, Math.max(i.idleAt, Date.now() + (i.idleTotal - SLACK_S) * 1000)) } : i));
            }
            return res;
        });
        return () => axios.interceptors.response.eject(id);
    }, []);

    // the clock
    useEffect(() => {
        if (!info) return undefined;
        const h = setInterval(async () => {
            const now = Date.now();
            // typing / scrolling without any request → keep alive (quietly)
            if (lastUserInput() > lastPing.current && now - lastPing.current > KEEPALIVE_MS && (info.idleAt - now) / 1000 < info.idleTotal - SLACK_S) {
                ping();
                return;
            }
            const idleLeft = Math.ceil((info.idleAt - now) / 1000);
            const absLeft = Math.ceil((info.absAt - now) / 1000);
            const which = absLeft <= idleLeft ? 'absolute' : 'idle';
            const secs = Math.min(idleLeft, absLeft);
            if (info.warning > 0 && secs <= info.warning && secs > 0) {
                if (left === null) {
                    // about to warn: make sure (another tab / request may have extended it)
                    const fresh = await sync();
                    if (fresh && Math.min(fresh.idleAt, fresh.absAt) - Date.now() > fresh.warning * 1000 + 2000) return;
                }
                setKind(which);
                setLeft(secs);
            } else if (secs <= 0) {
                setLeft(0);
                await sync(); // the server confirms → 401 → login page with the reason
            } else if (left !== null) {
                setLeft(null);
            }
        }, TICK_MS);
        return () => clearInterval(h);
    }, [info, left, ping, sync]);

    const stay = async () => {
        setBusy(true);
        await ping();
        setLeft(null);
        setBusy(false);
    };

    const signOutNow = async () => {
        setBusy(true);
        try { await axios.post('/api/account/logout', {}, { background: true }); } catch { /* ignore */ }
        announceSignedOut();
        goToLogin(null);
    };

    const open = left !== null && left > 0;
    const total = info?.warning || 60;
    return (
        <Dialog open={open} maxWidth="xs" fullWidth aria-labelledby="sw-title" className="sw-dialog">
            <DialogContent className="sw-body">
                <span className={`sw-icon ${kind === 'absolute' ? 'sw-icon--abs' : ''}`}>{kind === 'absolute' ? <LuShieldCheck /> : <LuClock />}</span>
                <h2 id="sw-title">{kind === 'absolute' ? t('SW_ABS_TITLE', 'Your session is ending') : t('SW_IDLE_TITLE', 'Are you still there?')}</h2>
                <p>
                    {kind === 'absolute'
                        ? t('SW_ABS_TEXT', 'For your security, you need to sign in again. Save your work — you will be signed out in')
                        : t('SW_IDLE_TEXT', 'For your security, you will be signed out because of inactivity in')}
                </p>
                <div className="sw-time" aria-live="polite">{formatCountdown(Math.max(0, left || 0))}</div>
                <LinearProgress variant="determinate" value={Math.max(0, Math.min(100, ((left || 0) / total) * 100))} className="sw-bar" color={kind === 'absolute' ? 'warning' : 'primary'} />
            </DialogContent>
            <DialogActions className="sw-actions">
                <Button onClick={signOutNow} disabled={busy} color="inherit">{t('SIGN_OUT', 'Sign out')}</Button>
                {kind === 'absolute'
                    ? <Button variant="contained" onClick={signOutNow} disabled={busy}>{t('SW_SIGN_IN_AGAIN', 'Sign in again now')}</Button>
                    : <Button variant="contained" onClick={stay} disabled={busy} autoFocus>{t('SW_STAY', 'Stay signed in')}</Button>}
            </DialogActions>
        </Dialog>
    );
}
