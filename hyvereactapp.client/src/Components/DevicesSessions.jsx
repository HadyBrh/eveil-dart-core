import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, CircularProgress, Skeleton, Tooltip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Clock as LuClock, LogOut as LuLogOut, Monitor as LuMonitor, ShieldCheck as LuShieldCheck, Smartphone as LuSmartphone } from 'lucide-react';
import { GetAction, PostAction } from '../Services/ApiService';
import { announceSignedOut, goToLogin } from '../Services/authSession';
import { withStepUp } from '../Services/stepUp';
import { parseSiteDate, siteNow } from './ui/cells';
import { useSnackbar } from './SnackbarProvider';
import ConfirmDialog from './ConfirmDialog';
import i18n from '../i18n/i18n';
import './DevicesSessions.css';

/*
  Profile → Devices & sessions: every browser / app install signed in to this account.
    • Sign out THIS device: always.
    • Sign out ANOTHER device: "Confirm it's you" (a code) first.
    • A sign-in younger than 24 h can't sign out OLDER devices (a friend / someone with your
      password can't kick you out) — its buttons are disabled and say when they unlock.
*/
const ago = (v, t) => {
    const d = parseSiteDate(v);
    if (!d) return '';
    const sec = Math.round((siteNow().getTime() - d.getTime()) / 1000);
    if (sec < 90) return t('DS_ACTIVE_NOW', 'Active now');
    const rtf = new Intl.RelativeTimeFormat(i18n.language || undefined, { numeric: 'auto' });
    const min = Math.round(sec / 60), hr = Math.round(sec / 3600), day = Math.round(sec / 86400);
    if (min < 60) return rtf.format(-min, 'minute');
    if (hr < 24) return rtf.format(-hr, 'hour');
    return rtf.format(-day, 'day');
};
const dateText = (v) => {
    const d = parseSiteDate(v);
    return d ? d.toLocaleString(i18n.language || undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
};
const errText = (res, t) => res?.data?.message || (typeof res?.error === 'string' ? res.error : null) || t('SOMETHING_WENT_WRONG', 'Something went wrong.');

export default function DevicesSessions() {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const [data, setData] = useState(null);         // { items, currentIsNew, hoursUntilTrusted }
    const [busy, setBusy] = useState(null);         // id being signed out / 'others'
    const [confirmOthers, setConfirmOthers] = useState(false);

    const load = useCallback(async () => {
        const res = await GetAction('/api/Auth/Sessions');
        setData(res && Array.isArray(res.items) ? res : { items: [] });
    }, []);
    useEffect(() => { load(); }, [load]);

    // opened from the e-mail / SMS security alert link (…/profile#sessions)
    useEffect(() => {
        if (data && window.location.hash === '#sessions') document.getElementById('sessions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [data]);

    const list = data?.items || [];
    const lockedText = t('DS_LOCKED_HINT', 'This sign-in is new. For your security it can sign out older devices in {{hours}} h — or use a device you’ve been signed in on longer.', { hours: data?.hoursUntilTrusted || 24 });

    const revoke = async (s) => {
        setBusy(s.id);
        const call = () => PostAction('/api/Auth/Sessions/Revoke', { id: s.id });
        const res = s.current ? await call() : await withStepUp(call);
        setBusy(null);
        if (res?.cancelled) return;
        if (!res?.success) { showMessage(errText(res, t), 'error'); load(); return; }
        if (res.data?.current) { announceSignedOut(); goToLogin(null); return; }
        showMessage(t('DS_SIGNED_OUT_ONE', '{{device}} was signed out.', { device: s.deviceName }), 'success');
        load();
    };

    const revokeOthers = async () => {
        setConfirmOthers(false);
        setBusy('others');
        const res = await withStepUp(() => PostAction('/api/Auth/Sessions/RevokeOthers', {}));
        setBusy(null);
        if (res?.cancelled) return;
        if (!res?.success) { showMessage(errText(res, t), 'error'); load(); return; }
        const { revoked = 0, blocked = 0 } = res.data || {};
        if (blocked > 0) showMessage(t('DS_SIGNED_OUT_SOME', '{{n}} device(s) signed out. {{b}} older device(s) can’t be signed out from this new sign-in yet.', { n: revoked, b: blocked }), 'warning');
        else showMessage(t('DS_SIGNED_OUT_OTHERS', 'All other devices were signed out.'), 'success');
        load();
    };

    const others = list.filter((s) => !s.current);
    const canEndAny = others.some((s) => s.canEnd);

    return (
        <div className="ds">
            {data?.currentIsNew && others.some((s) => !s.canEnd) && (
                <Alert severity="info" icon={<LuClock size={18} />} className="ds-new">{lockedText}</Alert>
            )}

            {data === null ? (
                <div className="ds-list">{[0, 1].map((k) => <Skeleton key={k} variant="rounded" height={64} />)}</div>
            ) : (
                <div className="ds-list">
                    {list.map((s) => {
                        const locked = !s.current && !s.canEnd;
                        const btn = (
                            <Button size="small" color={s.current ? 'inherit' : 'error'} variant={s.current ? 'text' : 'outlined'} className="ds-btn"
                                onClick={() => revoke(s)} disabled={!!busy || locked}
                                startIcon={busy === s.id ? <CircularProgress size={14} color="inherit" /> : <LuLogOut size={15} />}>
                                {t('SIGN_OUT', 'Sign out')}
                            </Button>
                        );
                        return (
                            <div key={s.id} className={`ds-row${s.current ? ' current' : ''}`}>
                                <span className="ds-icon">{s.kind === 'Mobile' ? <LuSmartphone /> : <LuMonitor />}</span>
                                <div className="ds-main">
                                    <div className="ds-name">
                                        <span className="ltr">{s.deviceName || t('DS_UNKNOWN', 'Unknown device')}</span>
                                        {s.current && <span className="ds-badge"><LuShieldCheck />{t('DS_THIS_DEVICE', 'This device')}</span>}
                                    </div>
                                    <div className="ds-meta">
                                        <span className={s.current ? 'ds-live' : ''}>{s.current ? t('DS_ACTIVE_NOW', 'Active now') : ago(s.lastSeen, t)}</span>
                                        {s.ip && <span className="ltr">IP {s.ip}</span>}
                                        <span>{t('DS_SIGNED_IN', 'Signed in {{date}}', { date: dateText(s.created) })}</span>
                                    </div>
                                </div>
                                {locked ? <Tooltip title={lockedText}><span>{btn}</span></Tooltip> : btn}
                            </div>
                        );
                    })}
                    {list.length === 0 && <div className="ds-empty">{t('DS_NONE', 'No active sessions.')}</div>}
                </div>
            )}

            {others.length > 0 && (
                <div className="ds-foot">
                    <span>{t('DS_OTHERS_HINT', "Don't recognise a device? Sign it out and change your password.")}</span>
                    <Button size="small" variant="contained" color="error" disableElevation onClick={() => setConfirmOthers(true)} disabled={!!busy || !canEndAny} className="ds-btn"
                        startIcon={busy === 'others' ? <CircularProgress size={14} color="inherit" /> : null}>
                        {t('DS_SIGN_OUT_OTHERS', 'Sign out all other devices ({{n}})', { n: others.filter((s) => s.canEnd).length })}
                    </Button>
                </div>
            )}

            <ConfirmDialog
                open={confirmOthers}
                onClose={() => setConfirmOthers(false)}
                onConfirm={revokeOthers}
                variant="warning"
                title={t('DS_CONFIRM_TITLE', 'Sign out all other devices?')}
                message={t('DS_CONFIRM_TEXT', 'Every other browser and app signed in to your account will be signed out right away. This device stays signed in.')}
                confirmText={t('DS_SIGN_OUT_ALL', 'Sign them out')}
            />
        </div>
    );
}
