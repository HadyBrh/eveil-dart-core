import React, { useEffect, useMemo, useState } from 'react';
import {
    Box,
    Button,
    TextField,
    Typography,
    Paper,
    Stack,
    IconButton,
    InputAdornment,
    CircularProgress,
    ToggleButton,
    ToggleButtonGroup,
    FormControl,
    InputLabel,
    FormHelperText,
    Alert,
    Checkbox,
    FormControlLabel,
    useMediaQuery,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { isValidPhoneNumber } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { useUser } from '../../Context/UserContext';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../../Components/LanguageSwitcher';
import { encryptData, decryptData } from '../../Utilities/CryptoUtility';
import ForgotPasswordModal from '../../Components/ForgotPasswordModal';
import useCountdown, { formatCountdown } from '../../Utilities/useCountdown';
import Footer from '../../Components/Footer';
import { peekReason } from '../../Services/authSession';
import { BRAND } from '../../Config/brand';
import PhoneField from '../../Components/PhoneField';

const loginContext = () => ({
    platform: 'React',
    deviceType: 'Web',
    os: navigator.platform,
    browser: navigator.userAgent,
});

export default function Login({ onLoginSuccess }) {
    const navigate = useNavigate();
    const isNarrow = useMediaQuery('(max-width:400px)');
    // Where to go after signing in (a page opened from a message link). Only local paths.
    const nextPath = (() => {
        const n = new URLSearchParams(window.location.search).get('next') || '';
        return n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard';
    })();
    const { refreshUser } = useUser();
    const { t } = useTranslation();

    // Which login methods this site allows (from public settings).
    const [config, setConfig] = useState(null);
    const [allowSignup, setAllowSignup] = useState(false);

    // 'password' | 'emailOtp' | 'phoneOtp'
    const [mode, setMode] = useState('password');
    // For OTP modes: 'request' (enter identifier) → 'enter' (type the code).
    const [otpStep, setOtpStep] = useState('request');
    // "Resend code in 0:59" — 60 s after each code, or the server's exact wait when limited.
    const [resendIn, startResend] = useCountdown();

    // Separate inputs per identifier kind. Phone holds a canonical E.164 value (e.g. "+9613964943")
    // produced by the country-aware PhoneInput, so login lookups always match what was stored.
    const [emailValue, setEmailValue] = useState('');
    const [phoneValue, setPhoneValue] = useState('');
    // In password mode, when BOTH email and phone logins are enabled, let the user pick which to use.
    const [pwIdentifierType, setPwIdentifierType] = useState('email');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    // Failed sign-in protection: { code: 'ACCOUNT_LOCKED' | 'IP_BLOCKED', message }
    const [blocked, setBlocked] = useState(null);
    const [blockedLeft, startBlocked] = useCountdown();
    const [info, setInfo] = useState(null);
    // ?reset=1 — opened from a security alert ("Reset my password")
    const [forgotOpen, setForgotOpen] = useState(() => new URLSearchParams(window.location.search).get('reset') === '1');
    // false = signed out when the browser closes (shared / public computers)
    const [rememberMe, setRememberMe] = useState(true);
    // Why the user landed here (?reason=CODE from the server, or the first reason this tab saw)
    const [reason, setReason] = useState(() => new URLSearchParams(window.location.search).get('reason') || peekReason());
    useEffect(() => {
        const on = (e) => setReason((r) => r || e.detail);
        window.addEventListener('auth-reason', on);
        return () => window.removeEventListener('auth-reason', on);
    }, []);
    const reasonText = (() => {
        const r = reason;
        if (!r) return null;
        const map = {
            SESSION_IDLE: t('REASON_SESSION_IDLE', 'You were signed out because you were inactive for a while.'),
            SESSION_EXPIRED: t('REASON_SESSION_EXPIRED', 'Your session has ended. Please sign in again.'),
            SESSION_REVOKED: t('REASON_SESSION_REVOKED', 'This device was signed out from your account. Please sign in again.'),
            PASSWORD_CHANGED: t('REASON_PASSWORD_CHANGED', 'Your password was changed. Please sign in with the new password.'),
            ACCOUNT_INACTIVE: t('REASON_ACCOUNT_INACTIVE', 'This account is no longer active. Please contact support.'),
            SESSION_UPGRADE: t('REASON_SESSION_ENDED', 'Please sign in again.'),
            SESSION_ENDED: t('REASON_SESSION_ENDED', 'Please sign in again.'),
        };
        return map[r] || null;
    })();

    useEffect(() => {
        let active = true;
        axios.get('/api/Setting/Public')
            .then((res) => {
                if (!active) return;
                const d = res.data || {};
                setAllowSignup(!!d.showDashboardSignup);
                // Default to email+password login when nothing comes back.
                const cfg = {
                    emailPassword: d.allowEmailPasswordLogin ?? true,
                    phonePassword: d.allowPhonePasswordLogin ?? false,
                    emailOtp: d.allowEmailOtpLogin ?? false,
                    phoneOtp: d.allowPhoneOtpLogin ?? false,
                };
                setConfig(cfg);
                // Pick the first available method as the initial mode.
                if (cfg.emailPassword || cfg.phonePassword) setMode('password');
                else if (cfg.emailOtp) setMode('emailOtp');
                else if (cfg.phoneOtp) setMode('phoneOtp');
            })
            .catch(() => setConfig({ emailPassword: true, phonePassword: false, emailOtp: false, phoneOtp: false }));
        return () => { active = false; };
    }, []);

    const availableModes = useMemo(() => {
        if (!config) return [];
        const list = [];
        if (config.emailPassword || config.phonePassword) list.push('password');
        if (config.emailOtp) list.push('emailOtp');
        if (config.phoneOtp) list.push('phoneOtp');
        return list;
    }, [config]);

    // Whether the current mode lets the user choose between email and phone (password + both enabled).
    const pwBothAllowed = mode === 'password' && !!config?.emailPassword && !!config?.phonePassword;

    // Which identifier kind the current input represents: 'email' | 'phone'.
    const identifierType = useMemo(() => {
        if (mode === 'emailOtp') return 'email';
        if (mode === 'phoneOtp') return 'phone';
        // password mode
        if (config?.emailPassword && config?.phonePassword) return pwIdentifierType;
        if (config?.phonePassword) return 'phone';
        return 'email';
    }, [mode, config, pwIdentifierType]);

    // The value actually sent to the API (E.164 for phone, trimmed for email).
    const identifier = identifierType === 'phone' ? (phoneValue || '') : emailValue.trim();

    // Field label depends on which identifier kind is active.
    const identifierLabel = identifierType === 'phone' ? t('PHONE_NUMBER') : t('EMAIL');

    const resetMessages = () => { setError(null); setInfo(null); setBlocked(null); };
    // Locked account / blocked IP get their own panel instead of a plain error line.
    const showError = (e, fallback) => {
        const d = e?.response?.data;
        if (d?.code === 'ACCOUNT_LOCKED' || d?.code === 'IP_BLOCKED') {
            setBlocked({ code: d.code, message: d.message });
            startBlocked((Number(d.retryAfterMinutes) || 1) * 60);
            return;
        }
        setError(d?.message || fallback);
    };

    const handleModeChange = (_e, value) => {
        if (!value) return;
        setMode(value);
        setOtpStep('request');
        setCode('');
        resetMessages();
    };

    const finishAuthenticated = async () => {
        if (onLoginSuccess) {
            await onLoginSuccess();
            await refreshUser();
        }
        navigate(nextPath, { replace: true });
    };

    // --- Password login (email or phone identifier) ---
    const handlePasswordLogin = async () => {
        setLoading(true);
        resetMessages();
        try {
            const encryptedData = encryptData({ identifier, password, rememberMe, context: loginContext() });
            const res = await axios.post('/api/account/login', { Data1: encryptedData });
            const data = decryptData(res.data);

            if (data.needEmailConfirmation || data.needPhoneConfirmation) {
                navigate('/verify', {
                    state: {
                        needEmailConfirmation: data.needEmailConfirmation,
                        needPhoneConfirmation: data.needPhoneConfirmation,
                        twoFactorChannel: data.twoFactorChannel,
                        next: nextPath,
                        rememberMe,
                        id: data.Id,
                    },
                });
                return;
            }
            await finishAuthenticated();
        } catch (e) {
            showError(e, t('INVALID_CREDENTIALS'));
        } finally {
            setLoading(false);
        }
    };

    // --- Passwordless OTP: step 1, request a code ---
    const requestOtp = async () => {
        setLoading(true);
        resetMessages();
        try {
            const method = mode === 'emailOtp' ? 'EmailOtp' : 'PhoneOtp';
            const encryptedData = encryptData({ identifier, method });
            const res = await axios.post('/api/account/login-otp/request', { Data1: encryptedData });
            // Response is intentionally generic (no account-existence leak).
            let after = 60;
            try { after = decryptData(res.data)?.resendAfterSeconds ?? 60; } catch { /* keep 60 */ }
            startResend(after);
            setOtpStep('enter');
            setInfo(mode === 'emailOtp'
                ? t('OTP_SENT_EMAIL', 'If an account exists, a code was sent to your email.')
                : t('OTP_SENT_PHONE', 'If an account exists, a code was sent by SMS.'));
        } catch (e) {
            if (e?.response?.data?.retryAfterSeconds) startResend(e.response.data.retryAfterSeconds);
            showError(e, t('SOMETHING_WENT_WRONG', 'Something went wrong. Please try again.'));
        } finally {
            setLoading(false);
        }
    };

    // --- Passwordless OTP: step 2, verify the code and sign in ---
    const verifyOtp = async () => {
        setLoading(true);
        resetMessages();
        try {
            const method = mode === 'emailOtp' ? 'EmailOtp' : 'PhoneOtp';
            const encryptedData = encryptData({ identifier, code, method, rememberMe, context: loginContext() });
            const res = await axios.post('/api/account/login-otp/verify', { Data1: encryptedData });
            const data = decryptData(res.data);
            if (data.authenticated) {
                await finishAuthenticated();
            } else {
                setError(t('INVALID_OR_EXPIRED_CODE', 'Invalid or expired code.'));
            }
        } catch (e) {
            showError(e, t('INVALID_OR_EXPIRED_CODE', 'Invalid or expired code.'));
        } finally {
            setLoading(false);
        }
    };

    // A phone identifier must be a valid international number before we let the user submit it
    // (skipped once we're on the OTP code-entry step, where the identifier is already locked in).
    const phoneInvalid = identifierType === 'phone' && otpStep !== 'enter' && !isValidPhoneNumber(identifier || '');
    const primaryDisabled = loading || !identifier || phoneInvalid
        || (mode === 'password' && !password)
        || (mode !== 'password' && otpStep === 'enter' && !code);

    const handlePrimary = () => {
        if (mode === 'password') return handlePasswordLogin();
        if (otpStep === 'request') return requestOtp();
        return verifyOtp();
    };

    const primaryLabel = () => {
        if (loading) return null;
        if (mode === 'password') return t('LOGIN');
        if (otpStep === 'request') return t('SEND_CODE', 'Send code');
        return t('VERIFY_AND_CONTINUE');
    };

    const modeLabel = (m) => {
        if (m === 'password') return t('LOGIN_WITH_PASSWORD', 'Password');
        if (m === 'emailOtp') return t('LOGIN_WITH_EMAIL_CODE', 'Email code');
        // phones: the short label keeps three tabs on one line
        return isNarrow ? t('SMS', 'SMS') : t('LOGIN_WITH_WHATSAPP_CODE', 'SMS code');
    };

    return (
        <>
            <Box
                sx={{
                    position: 'fixed',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    p: 2,
                    background: () =>
                        'var(--app-bg)',
                }}
            >
                <Box sx={{ position: 'absolute', top: 16, right: 16 }}>
                    <LanguageSwitcher />
                </Box>

                <Paper elevation={0} sx={{ width: '100%', maxWidth: 420, p: { xs: 2.25, sm: 4 }, borderRadius: '12px', border: '1px solid var(--app-border)', boxShadow: '0 1px 3px rgba(24,24,27,.04), 0 12px 32px rgba(24,24,27,.06)' }}>
                    <Stack spacing={3}>
                        <Box sx={{
                            textAlign: "center"
                        }}>
                            <Box component="img" src={BRAND.logo} alt="Logo" sx={{ height: 64, my: -1.5, filter: 'var(--app-sidebar-logo-filter)' }} />
                            <Typography variant="h5" sx={{
                                fontWeight: 600
                            }}>
                                {t('LOGIN_TITLE')}
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {t('LOGIN_DESCRIPTION')}
                            </Typography>
                        </Box>

                        {reasonText && (
                            <Alert severity="info" sx={{ py: 0.25, fontSize: 13, '& .MuiAlert-message': { py: 0.75 } }}>{reasonText}</Alert>
                        )}

                        {availableModes.length > 1 && (
                            <ToggleButtonGroup
                                exclusive
                                fullWidth
                                size="small"
                                color="primary"
                                value={mode}
                                onChange={handleModeChange}
                            >
                                {availableModes.map((m) => (
                                    <ToggleButton key={m} value={m} sx={{ textTransform: 'none', whiteSpace: 'nowrap', px: { xs: 0.75, sm: 1.5 }, fontSize: { xs: 12.5, sm: 13.5 }, minWidth: 0 }}>
                                        {modeLabel(m)}
                                    </ToggleButton>
                                ))}
                            </ToggleButtonGroup>
                        )}

                        {pwBothAllowed && (
                            <ToggleButtonGroup
                                exclusive
                                fullWidth
                                size="small"
                                color="primary"
                                value={pwIdentifierType}
                                onChange={(_e, v) => { if (v) { setPwIdentifierType(v); resetMessages(); } }}
                            >
                                <ToggleButton value="email" sx={{ textTransform: 'none', whiteSpace: 'nowrap', fontSize: { xs: 12.5, sm: 13.5 } }}>{t('EMAIL')}</ToggleButton>
                                <ToggleButton value="phone" sx={{ textTransform: 'none', whiteSpace: 'nowrap', fontSize: { xs: 12.5, sm: 13.5 } }}>{t('PHONE_NUMBER')}</ToggleButton>
                            </ToggleButtonGroup>
                        )}

                        {identifierType === 'phone' ? (
                            <FormControl fullWidth>
                                <InputLabel shrink htmlFor="login-phone">
                                    {identifierLabel}
                                </InputLabel>
                                <PhoneField
                                    id="login-phone"
                                    value={phoneValue}
                                    onChange={(value) => setPhoneValue(value || '')}
                                    className="mui-phone-input"
                                    disabled={mode !== 'password' && otpStep === 'enter'}
                                />
                            </FormControl>
                        ) : (
                            <TextField
                                label={identifierLabel}
                                type="email"
                                fullWidth
                                value={emailValue}
                                onChange={(e) => setEmailValue(e.target.value)}
                                disabled={mode !== 'password' && otpStep === 'enter'}
                            />
                        )}

                        {mode === 'password' && (
                            <TextField
                                label={t('PASSWORD')}
                                type={showPassword ? 'text' : 'password'}
                                fullWidth
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && !primaryDisabled) handlePrimary(); }}
                                slotProps={{
                                    input: {
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <IconButton onClick={() => setShowPassword(!showPassword)}>
                                                    {showPassword ? <VisibilityOff /> : <Visibility />}
                                                </IconButton>
                                            </InputAdornment>
                                        ),
                                    }
                                }}
                            />
                        )}

                        {mode !== 'password' && otpStep === 'enter' && (
                            <TextField
                                label={t('VERIFICATION_CODE', 'Verification code')}
                                fullWidth
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && !primaryDisabled) handlePrimary(); }}
                                slotProps={{
                                    htmlInput: { inputMode: 'numeric' }
                                }}
                            />
                        )}

                        <FormControlLabel
                            sx={{ mt: '-8px !important', mb: '-8px !important', alignSelf: 'flex-start', '& .MuiFormControlLabel-label': { fontSize: 13.5, color: 'text.secondary' } }}
                            control={<Checkbox size="small" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />}
                            label={t('REMEMBER_ME', 'Keep me signed in on this device')}
                        />

                        {info && <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>{info}</Typography>}
                        {error && <Typography color="error" variant="body2">{error}</Typography>}
                        {blocked && (
                            // Compact: title + live countdown on one line, the way out as a link.
                            <Alert
                                severity="warning"
                                sx={{
                                    py: 0.25, px: 1.5, alignItems: 'center', textAlign: 'start', fontSize: 13, lineHeight: 1.45,
                                    '& .MuiAlert-icon': { py: 0.5, mr: 1, fontSize: 20 },
                                    '& .MuiAlert-message': { py: 0.5 },
                                }}
                            >
                                <b>{blocked.code === 'ACCOUNT_LOCKED' ? t('ACCOUNT_LOCKED_TITLE', 'Account temporarily locked') : t('IP_BLOCKED_TITLE', 'Too many attempts')}</b>
                                {' · '}
                                {blockedLeft > 0
                                    ? <span style={{ fontVariantNumeric: 'tabular-nums' }}>{t('TRY_AGAIN_IN', 'try again in {{time}}', { time: formatCountdown(blockedLeft) })}</span>
                                    : t('TRY_AGAIN_NOW', 'you can try again now')}
                                {blocked.code === 'ACCOUNT_LOCKED' && (
                                    <>
                                        {' '}{t('OR', 'or')}{' '}
                                        <Box component="button" type="button" onClick={() => setForgotOpen(true)}
                                            sx={{ p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>
                                            {t('RESET_PASSWORD_BTN', 'reset your password')}
                                        </Box>
                                    </>
                                )}
                            </Alert>
                        )}

                        <Button
                            variant="contained"
                            size="large"
                            onClick={handlePrimary}
                            disabled={primaryDisabled}
                            sx={{ height: 48 }}
                        >
                            {loading ? <CircularProgress size={24} /> : primaryLabel()}
                        </Button>

                        {mode !== 'password' && otpStep === 'enter' && (
                            <Button
                                size="small"
                                onClick={requestOtp}
                                disabled={loading || resendIn > 0}
                                sx={{ textTransform: 'none', alignSelf: 'center', fontVariantNumeric: 'tabular-nums' }}
                            >
                                {resendIn > 0
                                    ? t('RESEND_CODE_IN', 'Resend code in {{time}}', { time: formatCountdown(resendIn) })
                                    : t('RESEND_CODE', 'Resend code')}
                            </Button>
                        )}

                        {mode === 'password' && (
                            <Button
                                size="small"
                                onClick={() => setForgotOpen(true)}
                                sx={{ textTransform: 'none', alignSelf: 'flex-end' }}
                            >
                                {t('FORGOT_PASSWORD')}
                            </Button>
                        )}

                        {allowSignup && (
                            <Stack
                                direction="row"
                                spacing={0.5}
                                sx={{
                                    justifyContent: "center",
                                    alignItems: "center"
                                }}>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('DONT_HAVE_ACCOUNT', "Don't have an account?")}
                                </Typography>
                                <Button
                                    size="small"
                                    onClick={() => navigate('/register' + (nextPath !== '/dashboard' ? '?next=' + encodeURIComponent(nextPath) : ''))}
                                    sx={{ textTransform: 'none' }}
                                >
                                    {t('SIGN_UP', 'Sign up')}
                                </Button>
                            </Stack>
                        )}
                    </Stack>
                </Paper>

                <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
                    <Footer />
                </Box>
            </Box>

            <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} />
        </>
    );
}
