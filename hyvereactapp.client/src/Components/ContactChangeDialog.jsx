import { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, InputLabel, Stack, TextField, Typography } from '@mui/material';
import { CircleCheck as LuCircleCheck, Clock as LuClock, Headset as LuHeadset, Mail as LuMail, MessageCircle as LuMessageCircle, Phone as LuPhone } from 'lucide-react';
import { formatPhoneNumber, formatPhoneNumberIntl, isValidPhoneNumber } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { useTranslation } from 'react-i18next';
import { PostAction } from '../Services/ApiService';
import useCountdown, { formatCountdown } from '../Utilities/useCountdown';
import PhoneField from './PhoneField';

/*
  Change (or verify) the e-mail / phone of the signed-in user.
    kind: 'Email' | 'Phone' | 'Verify'      verifyVia: 'Email' | 'Phone' (kind = Verify)
    options: server ContactChange/Options
  Steps: 1 prove it's you (code to a current contact; password only when none can receive one —
  then the change waits 48 h) → 2 new value → code to the NEW one → 3 done.
  "Can't access your e-mail or phone?" shows the support contacts from Settings.
*/
const mask = (e) => {
    const [n, d] = String(e || '').split('@');
    return d ? `${n.slice(0, 2)}${'•'.repeat(Math.max(3, n.length - 2))}@${d}` : e;
};
const maskPhone = (p) => {
    const d = String(p || '').replace(/[^\d+]/g, '');
    return d.length < 7 ? p : `${d.slice(0, 4)} ••• ${d.slice(-3)}`;
};
const err = (res, t) => (typeof res?.error === 'string' ? res.error : res?.error?.message) || t('SOMETHING_WENT_WRONG', 'Something went wrong.');

function ChoiceCard({ on, icon, title, sub, onClick }) {
    return (
        <Box component="button" type="button" role="radio" aria-checked={on} onClick={onClick}
            sx={{
                display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', p: '10px 12px', textAlign: 'start', cursor: 'pointer', font: 'inherit',
                border: '1.5px solid', borderColor: on ? 'primary.main' : 'divider', borderRadius: 2, bgcolor: on ? 'action.selected' : 'background.paper', color: 'text.primary',
            }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: '50%', flexShrink: 0, bgcolor: on ? 'primary.main' : 'action.hover', color: on ? 'primary.contrastText' : 'text.secondary' }}>{icon}</Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography>
                {sub && <Typography
                    variant="caption"
                    noWrap
                    component="div"
                    className="ltr"
                    sx={{
                        color: "text.secondary",
                        textAlign: 'start'
                    }}>{sub}</Typography>}
            </Box>
            <Box sx={{ width: 18, height: 18, borderRadius: '50%', flexShrink: 0, border: '2px solid', borderColor: on ? 'primary.main' : 'divider', display: 'grid', placeItems: 'center' }}>
                {on && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />}
            </Box>
        </Box>
    );
}

export default function ContactChangeDialog({ open, onClose, kind, verifyVia, options, onDone }) {
    const { t } = useTranslation();
    const [step, setStep] = useState('start');       // start | confirm | new | verifyNew | done
    const [via, setVia] = useState('Email');
    const [password, setPassword] = useState('');
    const [reqId, setReqId] = useState(null);
    const [code, setCode] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [sentTo, setSentTo] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [doneInfo, setDoneInfo] = useState(null);
    const [showSupport, setShowSupport] = useState(false);
    const [resendIn, startResend] = useCountdown();

    const o = options || {};
    const canEmail = !!o.canCodeEmail;
    const canPhone = !!o.canCodePhone;
    const passwordOnly = kind !== 'Verify' && !canEmail && !canPhone;

    useEffect(() => {
        if (!open) return;
        setStep('start'); setPassword(''); setReqId(null); setCode(''); setEmail(''); setPhone(''); setError(null); setDoneInfo(null); setShowSupport(false); startResend(0);
        // default proof channel: the verified one, else whatever can receive a code
        if (kind === 'Verify') setVia(verifyVia || 'Email');
        else setVia(o.emailVerified ? 'Email' : o.phoneVerified ? 'Phone' : canEmail ? 'Email' : 'Phone');
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    const title = kind === 'Verify'
        ? (verifyVia === 'Phone' ? t('CC_VERIFY_PHONE', 'Verify your phone') : t('CC_VERIFY_EMAIL', 'Verify your e-mail'))
        : kind === 'Email'
            ? (o.email ? t('CC_CHANGE_EMAIL', 'Change e-mail') : t('CC_ADD_EMAIL', 'Add e-mail'))
            : t('CC_CHANGE_PHONE', 'Change phone number');

    const call = async (url, body, after) => {
        setBusy(true); setError(null);
        const res = await PostAction(url, body);
        setBusy(false);
        if (!res?.success) {
            if (res?.data?.retryAfterSeconds) startResend(res.data.retryAfterSeconds);
            setError(err(res, t));
            return null;
        }
        after?.(res.data);
        return res.data;
    };

    // step 1: prove it's you
    const start = () => call('/api/ContactChange/Start', { kind, via: passwordOnly ? 'Password' : via, password: passwordOnly ? password : undefined }, (d) => {
        setReqId(d.id); setCode('');
        if (d.step === 'Confirmed') { setStep('new'); return; }
        setSentTo(d.sentTo || ''); startResend(d.resendAfterSeconds || 60); setStep('confirm');
    });
    const confirm = () => call('/api/ContactChange/Confirm', { id: reqId, code }, (d) => {
        setCode('');
        if (d.verified) { setDoneInfo({ verified: true }); setStep('done'); onDone?.(); return; }
        setStep('new');
    });
    // step 2: the new value → code to it
    const sendNew = () => {
        const parsed = phone ? parsePhoneNumberFromString(phone) : null;
        const body = kind === 'Email'
            ? { id: reqId, email: email.trim() }
            : { id: reqId, phoneNumberWithCode: formatPhoneNumberIntl(phone), phoneNumber: formatPhoneNumber(phone), phoneNumberCode: parsed?.countryCallingCode, countryCode: parsed?.country };
        return call('/api/ContactChange/SendNew', body, (d) => { setSentTo(d.sentTo || ''); startResend(d.resendAfterSeconds || 60); setCode(''); setStep('verifyNew'); });
    };
    const verifyNew = () => call('/api/ContactChange/VerifyNew', { id: reqId, code }, (d) => { setDoneInfo(d); setStep('done'); onDone?.(); });

    const newValid = kind === 'Email' ? /^\S+@\S+\.\S+$/.test(email.trim()) : !!phone && isValidPhoneNumber(phone);
    const primary = {
        start: { label: passwordOnly ? t('CONTINUE', 'Continue') : t('SEND_CODE', 'Send code'), run: start, disabled: passwordOnly ? !password : !!o.cooldownUntil && kind !== 'Verify' },
        confirm: { label: t('CONFIRM', 'Confirm'), run: confirm, disabled: code.trim().length < 4 },
        new: { label: t('SEND_CODE', 'Send code'), run: sendNew, disabled: !newValid },
        verifyNew: { label: t('CC_SAVE', 'Confirm & save'), run: verifyNew, disabled: code.trim().length < 4 },
    }[step];

    const support = o.support || {};
    const hasSupport = support.email || support.phone;
    const waLink = support.phone ? `https://wa.me/${String(support.phone).replace(/\D/g, '')}` : null;

    return (
        <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth
            sx={{ '& .MuiDialog-paper': { m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: undefined } } }}>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{
                    mt: 0.5
                }}>
                    {/* ---------------- step 1 */}
                    {step === 'start' && (
                        <>
                            {o.cooldownUntil && kind !== 'Verify' && (
                                <Alert severity="info" icon={<LuClock size={18} />}>{t('CC_COOLDOWN', 'For your security, the next change is possible after {{time}}.', { time: o.cooldownUntil })}</Alert>
                            )}
                            {passwordOnly ? (
                                <>
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>{t('CC_PASSWORD_INTRO', 'Your account has no e-mail or phone that can receive a code. Enter your password to continue — for your safety the change will take effect after 48 hours.')}</Typography>
                                    <TextField type="password" label={t('PASSWORD', 'Password')} fullWidth value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
                                </>
                            ) : kind === 'Verify' ? (
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {verifyVia === 'Phone'
                                        ? t('CC_VERIFY_PHONE_INTRO', "We'll send a code by SMS to {{to}}.", { to: maskPhone(o.phone) })
                                        : t('CC_VERIFY_EMAIL_INTRO', "We'll send a code to {{to}}.", { to: mask(o.email) })}
                                </Typography>
                            ) : (
                                <>
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>{t('CC_PROVE_INTRO', 'First, confirm it’s you. Where should we send a code?')}</Typography>
                                    <Stack spacing={1} role="radiogroup">
                                        {canEmail && <ChoiceCard on={via === 'Email'} onClick={() => setVia('Email')} icon={<LuMail size={18} />} title={t('CC_CURRENT_EMAIL', 'Current e-mail')} sub={mask(o.email)} />}
                                        {canPhone && <ChoiceCard on={via === 'Phone'} onClick={() => setVia('Phone')} icon={<LuMessageCircle size={18} />} title={t('CC_CURRENT_WHATSAPP', 'Current phone')} sub={maskPhone(o.phone)} />}
                                    </Stack>
                                </>
                            )}
                        </>
                    )}

                    {/* ---------------- codes */}
                    {(step === 'confirm' || step === 'verifyNew') && (
                        <>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {step === 'confirm'
                                    ? t('CC_CODE_SENT', 'Enter the code we sent to {{to}}.', { to: sentTo })
                                    : t('CC_CODE_SENT_NEW', 'Enter the code we sent to your new {{what}} {{to}}.', { what: kind === 'Email' ? t('CC_EMAIL_WORD', 'e-mail') : t('CC_PHONE_WORD', 'phone'), to: sentTo })}
                            </Typography>
                            <TextField label={t('VERIFICATION_CODE', 'Verification code')} fullWidth autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                                slotProps={{
                                    htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code' }
                                }} />
                            <Button size="small" sx={{ alignSelf: 'flex-start', textTransform: 'none', fontVariantNumeric: 'tabular-nums' }} disabled={resendIn > 0 || busy}
                                onClick={step === 'confirm' ? start : sendNew}>
                                {resendIn > 0 ? t('RESET_RESEND_IN', 'Send a new code in {{time}}', { time: formatCountdown(resendIn) }) : t('RESET_RESEND', 'Send a new code')}
                            </Button>
                        </>
                    )}

                    {/* ---------------- step 2 */}
                    {step === 'new' && (
                        <>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {kind === 'Email' ? t('CC_NEW_EMAIL_INTRO', 'Enter your new e-mail. We will send a code to it to make sure it’s yours.') : t('CC_NEW_PHONE_INTRO', 'Enter your new phone number. We will send a code by SMS to make sure it’s yours.')}
                            </Typography>
                            {kind === 'Email' ? (
                                <TextField type="email" label={t('CC_NEW_EMAIL', 'New e-mail')} fullWidth autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
                            ) : (
                                <FormControl fullWidth>
                                    <InputLabel shrink sx={{ position: 'relative', transform: 'none', mb: 0.5, fontSize: 13 }}>{t('CC_NEW_PHONE', 'New phone number')}</InputLabel>
                                    <PhoneField value={phone} onChange={(v) => setPhone(v || '')} className="mui-phone-input" />
                                </FormControl>
                            )}
                        </>
                    )}

                    {/* ---------------- done */}
                    {step === 'done' && (
                        <Stack
                            spacing={1.5}
                            sx={{
                                alignItems: "center",
                                textAlign: 'center',
                                py: 1
                            }}>
                            <Box sx={{ color: doneInfo?.step === 'Scheduled' ? 'warning.main' : 'success.main', '& svg': { width: 44, height: 44 } }}>{doneInfo?.step === 'Scheduled' ? <LuClock size={44} /> : <LuCircleCheck size={44} />}</Box>
                            <Typography variant="body1" sx={{ fontWeight: 600 }}>
                                {doneInfo?.verified ? t('CC_VERIFIED_DONE', 'Verified!')
                                    : doneInfo?.step === 'Scheduled' ? t('CC_SCHEDULED', 'Your change will take effect on {{time}}.', { time: doneInfo.appliesAt })
                                        : kind === 'Email' ? t('CC_EMAIL_DONE', 'Your e-mail was changed.') : t('CC_PHONE_DONE', 'Your phone number was changed.')}
                            </Typography>
                            {!doneInfo?.verified && (
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('CC_DONE_NOTE', 'For your security we signed out your other devices and sent an alert to your previous contact.')}
                                    {kind === 'Email' && doneInfo?.step !== 'Scheduled' ? ` ${t('CC_LOGIN_NOTE', 'Use your new e-mail to sign in.')}` : ''}
                                </Typography>
                            )}
                        </Stack>
                    )}

                    {error && <Alert severity="error" sx={{ py: 0 }}>{error}</Alert>}

                    {/* ---------------- support */}
                    {step !== 'done' && hasSupport && (
                        <Box>
                            <Button size="small" color="inherit" startIcon={<LuHeadset size={16} />} onClick={() => setShowSupport((v) => !v)} sx={{ textTransform: 'none', color: 'text.secondary', px: 0.5 }}>
                                {t('CC_NO_ACCESS', 'Can’t access your e-mail or phone?')}
                            </Button>
                            <Collapse in={showSupport}>
                                <Box sx={{ mt: 1, p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                                    <Typography variant="body2" sx={{ mb: 1 }}>{t('CC_SUPPORT_INTRO', 'Contact our support team — after checking it’s you, they can update it for you.')}</Typography>
                                    <Stack direction="row" spacing={1} useFlexGap sx={{
                                        flexWrap: "wrap"
                                    }}>
                                        {support.phone && <Button size="small" variant="outlined" startIcon={<LuPhone size={15} />} href={`tel:${String(support.phone).replace(/[^\d+]/g, '')}`} sx={{ textTransform: 'none' }}><span className="ltr">{support.phone}</span></Button>}
                                        {waLink && <Button size="small" variant="outlined" startIcon={<LuMessageCircle size={15} />} href={waLink} target="_blank" rel="noreferrer" sx={{ textTransform: 'none' }}>WhatsApp</Button>}
                                        {support.email && <Button size="small" variant="outlined" startIcon={<LuMail size={15} />} href={`mailto:${support.email}`} sx={{ textTransform: 'none' }}><span className="ltr">{support.email}</span></Button>}
                                    </Stack>
                                </Box>
                            </Collapse>
                        </Box>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                {step === 'done'
                    ? <Button variant="contained" onClick={onClose}>{t('DONE', 'Done')}</Button>
                    : (
                        <>
                            <Button onClick={onClose} disabled={busy}>{t('CANCEL', 'Cancel')}</Button>
                            <Button variant="contained" onClick={primary.run} disabled={busy || primary.disabled}>
                                {busy ? <CircularProgress size={20} color="inherit" /> : primary.label}
                            </Button>
                        </>
                    )}
            </DialogActions>
        </Dialog>
    );
}
