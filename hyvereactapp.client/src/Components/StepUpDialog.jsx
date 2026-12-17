import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Mail as LuMail, MessageCircle as LuMessageCircle, ShieldCheck as LuShieldCheck } from 'lucide-react';
import { GetAction, PostAction } from '../Services/ApiService';
import { registerStepUp } from '../Services/stepUp';
import useCountdown, { formatCountdown } from '../Utilities/useCountdown';
import './StepUpDialog.css';

/*
  "Confirm it's you" — a code to the account owner's verified e-mail or phone (the password alone
  is not enough: whoever is using the account may know it). Mounted once (SidebarLayout); opened by
  Services/stepUp.js. Resolves true when confirmed, false when closed.
*/
const err = (res, t) => (typeof res?.error === 'string' ? res.error : res?.error?.message) || t('SOMETHING_WENT_WRONG', 'Something went wrong.');

export default function StepUpDialog() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [info, setInfo] = useState(null);           // { email, phone, password, minutes }
    const [via, setVia] = useState('Email');
    const [step, setStep] = useState('choose');        // choose | code
    const [sentTo, setSentTo] = useState('');
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [resendIn, startResend] = useCountdown();
    const resolver = useRef(null);

    const finish = useCallback((ok) => {
        setOpen(false);
        resolver.current?.(ok);
        resolver.current = null;
    }, []);

    const openDialog = useCallback(() => new Promise((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setInfo(null); setStep('choose'); setCode(''); setPassword(''); setError(null); setSentTo('');
        setOpen(true);
        GetAction('/api/Auth/StepUp').then((d) => {
            if (!d) { finish(false); return; }
            if (d.verified) { finish(true); return; }   // already confirmed (another tab, a moment ago)
            setInfo(d);
            setVia(d.email ? 'Email' : 'Phone');
            setStep(d.password ? 'code' : 'choose');
        });
    }), [finish]);

    useEffect(() => registerStepUp(openDialog), [openDialog]);

    const send = async () => {
        setBusy(true); setError(null);
        const res = await PostAction('/api/Auth/StepUp/Send', { via });
        setBusy(false);
        if (!res?.success) {
            if (res?.data?.retryAfterSeconds) startResend(res.data.retryAfterSeconds);
            setError(err(res, t));
            return;
        }
        setSentTo(res.data?.sentTo || '');
        startResend(res.data?.resendAfterSeconds ?? 60);
        setStep('code');
    };

    const verify = async () => {
        setBusy(true); setError(null);
        const res = await PostAction('/api/Auth/StepUp/Verify', info?.password ? { password } : { code: code.trim() });
        setBusy(false);
        if (!res?.success) { setError(err(res, t)); return; }
        finish(true);
    };

    const usePassword = !!info?.password;
    return (
        <Dialog open={open} onClose={() => !busy && finish(false)} maxWidth="xs" fullWidth className="su-dialog">
            <DialogContent className="su-body">
                <span className="su-icon"><LuShieldCheck /></span>
                <h2>{t('SU_TITLE', "Confirm it's you")}</h2>
                <p>{t('SU_TEXT', 'For your security, we need to make sure it’s really you before this change.')}</p>

                {!info ? (
                    <div className="su-loading"><CircularProgress size={24} /></div>
                ) : usePassword ? (
                    <TextField type="password" label={t('CURRENT_PASSWORD', 'Current password')} value={password} onChange={(e) => setPassword(e.target.value)}
                        fullWidth autoFocus size="small" onKeyDown={(e) => { if (e.key === 'Enter' && password) verify(); }} />
                ) : step === 'choose' ? (
                    <>
                        {info.email && info.phone && (
                            <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={via} onChange={(e, v) => v && setVia(v)} className="su-seg">
                                <ToggleButton value="Email"><LuMail size={15} />{t('EMAIL', 'Email')}</ToggleButton>
                                <ToggleButton value="Phone"><LuMessageCircle size={15} />{t('SMS', 'SMS')}</ToggleButton>
                            </ToggleButtonGroup>
                        )}
                        <div className="su-dest">
                            {t('SU_WE_SEND', 'We’ll send a code to')} <b className="ltr">{via === 'Email' ? info.email : info.phone}</b>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="su-dest">{t('SU_ENTER', 'Enter the code we sent to')} <b className="ltr">{sentTo}</b></div>
                        <TextField value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))} placeholder="••••••" fullWidth autoFocus size="small"
                            onKeyDown={(e) => { if (e.key === 'Enter' && code) verify(); }}
                            slotProps={{
                                htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code', className: 'su-code' }
                            }} />
                        <Button size="small" onClick={send} disabled={busy || resendIn > 0} className="su-resend">
                            {resendIn > 0 ? t('RESEND_CODE_IN', 'Resend code in {{time}}', { time: formatCountdown(resendIn) }) : t('RESEND_CODE', 'Resend code')}
                        </Button>
                    </>
                )}
                {error && <Alert severity="error" sx={{ mt: 1.5, textAlign: 'start', py: 0 }}>{error}</Alert>}
                {info?.minutes ? <div className="su-note">{t('SU_NOTE', 'You won’t be asked again on this device for {{n}} minutes.', { n: info.minutes })}</div> : null}
            </DialogContent>
            <DialogActions className="su-actions">
                <Button onClick={() => finish(false)} disabled={busy} color="inherit">{t('CANCEL', 'Cancel')}</Button>
                {info && !usePassword && step === 'choose'
                    ? <Button variant="contained" onClick={send} disabled={busy || resendIn > 0}>{busy ? <CircularProgress size={18} color="inherit" /> : t('SEND_CODE', 'Send code')}</Button>
                    : <Button variant="contained" onClick={verify} disabled={busy || !info || (usePassword ? !password : !code)}>{busy ? <CircularProgress size={18} color="inherit" /> : t('SU_CONFIRM', 'Confirm')}</Button>}
            </DialogActions>
        </Dialog>
    );
}
