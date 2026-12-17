import React, { useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    FormControl,
    FormHelperText,
    IconButton,
    InputAdornment,
    InputLabel,
    Paper,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { isValidPhoneNumber, formatPhoneNumber, formatPhoneNumberIntl } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { useTranslation } from 'react-i18next';
import { useUser } from '../../Context/UserContext';
import LanguageSwitcher from '../../Components/LanguageSwitcher';
import Footer from '../../Components/Footer';
import { encryptData, decryptData } from '../../Utilities/CryptoUtility';
import PhoneField from '../../Components/PhoneField';
import { fieldErrorsOf } from '../../Services/ApiService';

// Turns a failed axios response (either a { message } object or an ASP.NET Identity error array)
// into a single readable line.
const extractError = (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;
    if (typeof data === 'string') return data;
    if (data.message) return data.message;
    if (Array.isArray(data)) return data.map((e) => e.description || e.Description).filter(Boolean).join(' ');
    return fallback;
};

export default function Register({ onLoginSuccess }) {
    const navigate = useNavigate();
    // Where to go after signing up (e.g. back to the shop checkout). Only local paths.
    const nextParam = new URLSearchParams(window.location.search).get('next') || '';
    const nextPath = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/dashboard';
    const { refreshUser } = useUser();
    const { t } = useTranslation();

    const [form, setForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        countryCode: '',
        phoneNumberCode: '',
        password: '',
        confirmPassword: '',
    });
    const [errors, setErrors] = useState({});
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Signup may be disabled — if so, don't leave the visitor stranded on this page.
    const [allowed, setAllowed] = useState(true);
    useEffect(() => {
        let active = true;
        axios.get('/api/Setting/Public')
            .then((res) => { if (active && res.data && res.data.showDashboardSignup === false) { setAllowed(false); navigate('/login'); } })
            .catch(() => { });
        return () => { active = false; };
    }, [navigate]);

    const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

    const validate = () => {
        const e = {};
        if (!form.firstName.trim()) e.firstName = t('ERR_FIELD_REQUIRED', { field: t('FIRST_NAME') });
        if (!form.email.trim()) e.email = t('ERR_FIELD_REQUIRED', { field: t('EMAIL') });
        else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = t('ERR_EMAIL_INVALID');
        if (!form.phone || !isValidPhoneNumber(form.phone)) e.phone = t('ERR_PHONE_INVALID');
        if (!form.password) e.password = t('ERR_FIELD_REQUIRED', { field: t('PASSWORD') });
        else if (form.password.length < 6) e.password = t('ERR_PASSWORD_MIN', 'Password must be at least 6 characters.');
        if (form.confirmPassword !== form.password) e.confirmPassword = t('ERR_PASSWORDS_DONT_MATCH', 'Passwords do not match.');
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleRegister = async () => {
        if (!validate()) return;
        setLoading(true);
        setError(null);

        try {
            const encrypted = encryptData({
                firstName: form.firstName.trim(),
                lastName: form.lastName.trim(),
                email: form.email.trim(),
                password: form.password,
                phoneNumber: formatPhoneNumber(form.phone),
                phoneNumberWithCode: formatPhoneNumberIntl(form.phone),
                phoneNumberCode: form.phoneNumberCode,
                countryCode: form.countryCode,
                context: {
                    platform: 'React',
                    deviceType: 'Web',
                    os: navigator.platform,
                    browser: navigator.userAgent,
                },
            });

            const res = await axios.post('/api/account/Register', { Data1: encrypted });
            const data = decryptData(res.data);

            // Verification required → go to the shared verification page (same flow as login).
            if (data.needEmailConfirmation || data.needPhoneConfirmation) {
                navigate('/verify', {
                    state: {
                        needEmailConfirmation: data.needEmailConfirmation,
                        needPhoneConfirmation: data.needPhoneConfirmation,
                        id: data.Id,
                        next: nextPath,
                    },
                });
                return;
            }

            // No verification needed → the server already signed us in. Go straight to the dashboard.
            if (data.authenticated) {
                if (onLoginSuccess) await onLoginSuccess();
                await refreshUser();
                navigate(nextPath, { replace: true });
            }
        } catch (err) {
            // The server checked the whole form → every problem under its own input at once.
            const fieldErrors = fieldErrorsOf(err?.response?.data, { phoneNumber: 'phone' });
            if (fieldErrors) {
                setErrors(prev => ({ ...prev, ...fieldErrors }));
                const unplaced = Object.entries(fieldErrors).filter(([k]) => !(k in form)).map(([, v]) => v);
                setError(unplaced.length ? unplaced.join(' ') : null);
            } else {
                setError(extractError(err, t('SOMETHING_WENT_WRONG', 'Something went wrong.')));
            }
        } finally {
            setLoading(false);
        }
    };

    if (!allowed) return null;

    return (
        <>
            <Box
                sx={{
                    position: 'relative',
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    p: 2,
                    background: () =>
                        'var(--app-bg)',
                }}
            >
                <Box sx={{ position: 'absolute', top: 16, right: 16, zIndex: 1 }}>
                    <LanguageSwitcher />
                </Box>

                <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                <Paper elevation={0} sx={{ width: '100%', maxWidth: 460, p: { xs: 3, sm: 4 }, borderRadius: '12px', border: '1px solid var(--app-border)', boxShadow: '0 1px 3px rgba(24,24,27,.04), 0 12px 32px rgba(24,24,27,.06)' }}>
                    <Stack spacing={2.5}>
                        <Box sx={{
                            textAlign: "center"
                        }}>
                            <Typography variant="h5" sx={{
                                fontWeight: 700
                            }}>
                                {t('SIGNUP_TITLE', 'Create your account')}
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {t('SIGNUP_DESCRIPTION', 'Sign up to get started.')}
                            </Typography>
                        </Box>

                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                            <TextField
                                label={t('FIRST_NAME')}
                                fullWidth
                                value={form.firstName}
                                onChange={(e) => setField('firstName', e.target.value)}
                                error={!!errors.firstName}
                                helperText={errors.firstName}
                            />
                            <TextField
                                label={t('LAST_NAME')}
                                fullWidth
                                value={form.lastName}
                                onChange={(e) => setField('lastName', e.target.value)}
                            />
                        </Stack>

                        <TextField
                            label={t('EMAIL')}
                            type="email"
                            fullWidth
                            value={form.email}
                            onChange={(e) => setField('email', e.target.value)}
                            error={!!errors.email}
                            helperText={errors.email}
                        />

                        <FormControl fullWidth error={!!errors.phone}>
                            <InputLabel shrink htmlFor="signup-phone">
                                {t('PHONE_NUMBER')}
                            </InputLabel>
                            <PhoneField
                                id="signup-phone"
                                value={form.phone}
                                onChange={(value) => {
                                    const next = { phone: value || '' };
                                    if (value) {
                                        const parsed = parsePhoneNumberFromString(value);
                                        if (parsed) {
                                            next.countryCode = parsed.country;
                                            next.phoneNumberCode = parsed.countryCallingCode;
                                        }
                                    }
                                    setForm((f) => ({ ...f, ...next }));
                                }}
                                className="mui-phone-input"
                            />
                            {errors.phone && <FormHelperText>{errors.phone}</FormHelperText>}
                        </FormControl>

                        <TextField
                            label={t('PASSWORD')}
                            type={showPassword ? 'text' : 'password'}
                            fullWidth
                            value={form.password}
                            onChange={(e) => setField('password', e.target.value)}
                            error={!!errors.password}
                            helperText={errors.password}
                            slotProps={{
                                input: {
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton onClick={() => setShowPassword((s) => !s)} edge="end">
                                                {showPassword ? <VisibilityOff /> : <Visibility />}
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                }
                            }}
                        />

                        <TextField
                            label={t('CONFIRM_PASSWORD')}
                            type={showConfirm ? 'text' : 'password'}
                            fullWidth
                            value={form.confirmPassword}
                            onChange={(e) => setField('confirmPassword', e.target.value)}
                            error={!!errors.confirmPassword}
                            helperText={errors.confirmPassword}
                            slotProps={{
                                input: {
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton onClick={() => setShowConfirm((s) => !s)} edge="end">
                                                {showConfirm ? <VisibilityOff /> : <Visibility />}
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                }
                            }}
                        />

                        {error && <Alert severity="error">{error}</Alert>}

                        <Button
                            variant="contained"
                            size="large"
                            onClick={handleRegister}
                            disabled={loading}
                            sx={{ height: 48 }}
                        >
                            {loading ? <CircularProgress size={24} color="inherit" /> : t('CREATE_ACCOUNT', 'Create account')}
                        </Button>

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
                                {t('ALREADY_HAVE_ACCOUNT', 'Already have an account?')}
                            </Typography>
                            <Button size="small" onClick={() => navigate('/login' + window.location.search)} sx={{ textTransform: 'none' }}>
                                {t('LOGIN')}
                            </Button>
                        </Stack>
                    </Stack>
                </Paper>
                </Box>

                <Box sx={{ mt: 4 }}>
                    <Footer />
                </Box>
            </Box>
        </>
    );
}
