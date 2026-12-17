import React, { useEffect, useState } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Typography,
    Stack,
    CircularProgress,

    Box,
    FormControl,
    InputLabel,
} from '@mui/material';
import { Mail as LuMail, MessageCircle as LuMessageCircle } from 'lucide-react';
import axios from 'axios';
import 'react-phone-number-input/style.css';
import { useTranslation } from 'react-i18next';
import { encryptData, decryptData } from '../Utilities/CryptoUtility';
import useCountdown, { formatCountdown } from '../Utilities/useCountdown';
import { PostAction } from '../Services/ApiService';
import { useSnackbar } from './SnackbarProvider';
import PhoneField from './PhoneField';

// "rana.haddad@mail.com" → "ra•••••••@mail.com" (enough to recognise, not to expose).
const maskEmail = (e) => {
    const [name, domain] = String(e || '').split('@');
    if (!domain) return e;
    return `${name.slice(0, 2)}${'•'.repeat(Math.max(3, name.length - 2))}@${domain}`;
};
// "+961 3 964 943" → "+961 ••• 943"
const maskPhone = (p) => {
    const d = String(p || '').replace(/[^\d+]/g, '');
    return d.length < 6 ? p : `${d.slice(0, 4)} ••• ${d.slice(-3)}`;
};

/*
  Password reset with a one-time code. Where the code goes follows
  Settings → Sign-in & security → "Password reset code":
    Email · Phone (SMS) · Both · Let the user choose.
  The account is found by email OR phone number.

  email / phone (optional): the signed-in user's contacts (Profile page) — the window then
  skips the identifier field and just shows where the code will be sent.
*/
export default function ForgotPasswordModal({ open, onClose, email: knownEmail, phone: knownPhone }) {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const known = !!(knownEmail || knownPhone);

    const [mode, setMode] = useState('Email');
    const [step, setStep] = useState(1);
    const [idType, setIdType] = useState('email');
    const [email, setEmail] = useState(knownEmail || '');
    const [phone, setPhone] = useState('');
    const [code, setCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [info, setInfo] = useState(null);
    // Resend countdown: 60 s after each code, or the exact wait when the limits are reached.
    const [resendIn, startResend] = useCountdown();
    const [resending, setResending] = useState(false);

    // Read the reset mode each time the window opens (public endpoint, works signed out).
    useEffect(() => {
        if (!open) return;
        setEmail(knownEmail || '');
        axios.get('/api/Setting/Public').then((r) => {
            const m = r?.data?.passwordResetMode || 'Email';
            setMode(m);
            const phoneFirst = m === 'Phone' || (known && !knownEmail);
            setIdType(phoneFirst ? 'phone' : 'email');
        }).catch(() => setMode('Email'));
    }, [open, knownEmail]); // eslint-disable-line react-hooks/exhaustive-deps

    // ONE choice, following the setting: Email → email only, Phone → phone only,
    // UserChoice → the user picks Email or Phone; what they pick is both what they type and
    // where the code goes (email, or SMS). Signed in: only the contacts the account has.
    const options = (mode === 'Email' ? ['email'] : mode === 'Phone' ? ['phone'] : ['email', 'phone'])
        .filter((o) => !known || (o === 'email' ? !!knownEmail : !!knownPhone));
    const fallback = known ? (knownEmail ? 'email' : 'phone') : 'email';
    const pick = options.includes(idType) ? idType : (options[0] || fallback);

    const identifier = known
        ? (pick === 'phone' ? knownPhone : knownEmail) || knownEmail || knownPhone
        : (pick === 'phone' ? phone : email.trim());

    const target = pick === 'phone'
        ? (known ? maskPhone(knownPhone) : (phone ? maskPhone(phone) : t('RESET_YOUR_WHATSAPP', 'your phone')))
        : (known ? maskEmail(knownEmail) : (email ? maskEmail(email) : t('RESET_YOUR_EMAIL', 'your email')));
    const sentText = pick === 'phone'
        ? t('RESET_SENT_PHONE', 'Code sent by SMS to {{phone}}.', { phone: target })
        : t('CODE_SENT_TO', 'Code sent to {{email}}', { email: target });

    // Sends (or re-sends) the reset code. Returns true when a code went out.
    const sendCode = async () => {
        const result = await PostAction('/api/account/forgot-password', {
            Data1: encryptData({ identifier, email: identifier?.includes('@') ? identifier : undefined, channel: pick === 'phone' ? 'Phone' : 'Email' }),
        });
        if (!result.success) {
            // Too many codes → the countdown shows exactly how long to wait.
            if (result.data?.code === 'RATE_LIMITED' && result.data?.retryAfterSeconds) startResend(result.data.retryAfterSeconds);
            setError(result.error);
            return false;
        }
        let after = 60;
        try { after = decryptData(result.data)?.resendAfterSeconds ?? 60; } catch { /* keep 60 */ }
        startResend(after);
        return true;
    };

    const resend = async () => {
        setError(null);
        setInfo(null);
        setResending(true);
        const ok = await sendCode();
        setResending(false);
        if (ok) { setCode(''); setInfo(t('RESET_NEW_CODE_SENT', 'A new code was sent. The previous one no longer works.')); }
    };

    const handleNext = async () => {
        setError(null);
        setInfo(null);

        if (step === 1) {
            setLoading(true);
            const ok = await sendCode();
            setLoading(false);
            if (ok) setStep(2);
            return;
        }

        if (step === 2) {
            setLoading(true);
            const result = await PostAction('/api/account/verify-reset-code', { Data1: encryptData({ identifier, code }) });
            setLoading(false);
            if (!result.success) { setError(result.error); return; }
            setStep(3);
            return;
        }

        if (step === 3) {
            if (newPassword !== confirmPassword) { setError(t('PASSWORDS_DO_NOT_MATCH')); return; }
            setLoading(true);
            const result = await PostAction('/api/account/reset-password', { Data1: encryptData({ identifier, code, newPassword }) });
            setLoading(false);
            if (!result.success) { setError(result.error); return; }
            showMessage(t('PASSWORD_RESET_DONE', 'Your password has been changed.'), 'success');
            handleClose();
        }
    };

    const handleClose = () => {
        setStep(1);
        setEmail(knownEmail || '');
        setPhone('');
        setCode('');
        setNewPassword('');
        setConfirmPassword('');
        setError(null);
        setInfo(null);
        setLoading(false);
        onClose();
    };

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth
            // phones: use the width (16 px margins instead of 32) and stay above the keyboard
            sx={{ '& .MuiDialog-paper': { m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: undefined }, maxHeight: { xs: 'calc(100% - 32px)', sm: undefined } } }}>
            <DialogTitle>
                {step === 1 && t('FORGOT_PASSWORD')}
                {step === 2 && t('ENTER_VERIFICATION_CODE')}
                {step === 3 && t('SET_NEW_PASSWORD')}
            </DialogTitle>

            <DialogContent>
                <Stack spacing={2} sx={{
                    mt: 1
                }}>
                    {step === 1 && (
                        <>
                            <Typography variant="body2" sx={{ color: known ? 'text.secondary' : undefined }}>
                                {known
                                    ? (options.length > 1
                                        ? t('RESET_PICK_WHERE', 'Where should we send the verification code?')
                                        : pick === 'phone'
                                            ? t('RESET_WILL_SEND_PHONE', "We'll send a verification code by SMS to {{phone}}.", { phone: target })
                                            : t('FORGOT_PASSWORD_SEND_TO', "We'll send a verification code to {{email}}.", { email: target }))
                                    : mode === 'Phone'
                                        ? t('RESET_ENTER_PHONE', 'Enter the phone number of your account. We will send you a code by SMS to reset your password.')
                                        : mode === 'Email'
                                            ? t('FORGOT_PASSWORD_EMAIL_DESC')
                                            : t('RESET_ENTER_ID_CHOICE', 'Reset with your email or your phone number — the code is sent there.')}
                            </Typography>

                            {/* the single choice (UserChoice only): Email ↔ Phone (SMS) */}
                            {/* the single choice (UserChoice only): full-width cards, one per channel —
                                readable on any phone width (masked e-mail / number never wrap or squeeze) */}
                            {options.length > 1 && (
                                <Stack spacing={1} role="radiogroup">
                                    {[
                                        ['email', <LuMail key="m" size={18} />, t('EMAIL'), known ? maskEmail(knownEmail) : null],
                                        ['phone', <LuMessageCircle key="w" size={18} />, t('SMS', 'SMS'), known ? maskPhone(knownPhone) : t('PHONE_NUMBER', 'Phone number')],
                                    ].map(([value, icon, title, sub]) => {
                                        const on = pick === value;
                                        return (
                                            <Box key={value} component="button" type="button" role="radio" aria-checked={on} onClick={() => setIdType(value)}
                                                sx={{
                                                    display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', p: '10px 12px', textAlign: 'start', cursor: 'pointer',
                                                    border: '1.5px solid', borderColor: on ? 'primary.main' : 'divider', borderRadius: 2,
                                                    bgcolor: on ? 'action.selected' : 'background.paper', color: 'text.primary', font: 'inherit',
                                                    transition: 'border-color .15s, background-color .15s',
                                                }}>
                                                <Box sx={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: '50%', flexShrink: 0, bgcolor: on ? 'primary.main' : 'action.hover', color: on ? 'primary.contrastText' : 'text.secondary' }}>
                                                    {icon}
                                                </Box>
                                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>{title}</Typography>
                                                    {sub && <Typography
                                                        variant="caption"
                                                        noWrap
                                                        component="div"
                                                        sx={{
                                                            color: "text.secondary",
                                                            direction: 'ltr',
                                                            textAlign: 'start',
                                                            unicodeBidi: 'plaintext'
                                                        }}>{sub}</Typography>}
                                                </Box>
                                                <Box sx={{ width: 18, height: 18, borderRadius: '50%', flexShrink: 0, border: '2px solid', borderColor: on ? 'primary.main' : 'divider', display: 'grid', placeItems: 'center' }}>
                                                    {on && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />}
                                                </Box>
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            )}

                            {!known && (pick === 'email' ? (
                                <TextField label={t('EMAIL')} type="email" fullWidth value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
                            ) : (
                                <FormControl fullWidth>
                                    <InputLabel shrink sx={{ position: 'relative', transform: 'none', mb: 0.5, fontSize: 13 }}>{t('PHONE_NUMBER', 'Phone number')}</InputLabel>
                                    <PhoneField value={phone} onChange={(v) => setPhone(v || '')} className="mui-phone-input" />
                                </FormControl>
                            ))}
                        </>
                    )}

                    {step === 2 && (
                        <TextField
                            helperText={sentText}
                            label={t('VERIFICATION_CODE')}
                            fullWidth
                            autoFocus
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            slotProps={{
                                htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code' }
                            }}
                        />
                    )}

                    {step === 3 && (
                        <>
                            <TextField label={t('NEW_PASSWORD')} type="password" fullWidth value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                            <TextField label={t('CONFIRM_NEW_PASSWORD')} type="password" fullWidth value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                        </>
                    )}

                    {info && <Typography variant="body2" sx={{
                        color: "success.main"
                    }}>{info}</Typography>}
                    {error && (
                        <Typography color="error" variant="body2">
                            {typeof error === 'string' ? error : (error?.message || t('SOMETHING_WENT_WRONG', 'Something went wrong.'))}
                        </Typography>
                    )}
                </Stack>
            </DialogContent>

            <DialogActions>
                {step === 2 && (
                    <Button onClick={resend} disabled={resendIn > 0 || resending} sx={{ mr: 'auto', textTransform: 'none', fontVariantNumeric: 'tabular-nums' }}>
                        {resending
                            ? <CircularProgress size={16} color="inherit" />
                            : resendIn > 0
                                ? t('RESET_RESEND_IN', 'Send a new code in {{time}}', { time: formatCountdown(resendIn) })
                                : t('RESET_RESEND', 'Send a new code')}
                    </Button>
                )}
                <Button onClick={handleClose}>{t('CANCEL')}</Button>
                <Button
                    variant="contained"
                    onClick={handleNext}
                    disabled={
                        loading ||
                        (step === 1 && (!identifier || resendIn > 0)) ||
                        (step === 2 && !code) ||
                        (step === 3 && (!newPassword || !confirmPassword))
                    }
                >
                    {loading ? <CircularProgress size={20} color="inherit" /> : (step === 3 ? t('CONFIRM') : (step === 1 ? (resendIn > 0 ? t('SEND_CODE_IN', 'Send code ({{time}})', { time: formatCountdown(resendIn) }) : t('SEND_CODE', 'Send code')) : t('NEXT')))}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
