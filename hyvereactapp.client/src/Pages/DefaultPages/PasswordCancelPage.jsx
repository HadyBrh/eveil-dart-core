import { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { CircleCheck as LuCircleCheck, ShieldAlert as LuShieldAlert } from 'lucide-react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { PostAction } from '../../Services/ApiService';
import ForgotPasswordModal from '../../Components/ForgotPasswordModal';
import LanguageSwitcher from '../../Components/LanguageSwitcher';

/*
  "Not me — cancel the change" — opened from the security alert sent when a NEW sign-in asked to
  change the password (it waits 24 h). Needs a button press (link previews open links by
  themselves). Cancelling also signs out the device that asked; then we suggest a new password.
*/
export default function PasswordCancelPage() {
    const { t } = useTranslation();
    const token = new URLSearchParams(window.location.search).get('token') || '';
    const [state, setState] = useState('ask'); // ask | busy | cancelled | applied | done | error
    const [device, setDevice] = useState('');
    const [error, setError] = useState('');
    const [forgot, setForgot] = useState(false);
    const [support, setSupport] = useState(null);

    useEffect(() => {
        axios.get('/api/Setting/Public').then((r) => setSupport(r?.data || null)).catch(() => {});
    }, []);

    const cancel = async () => {
        setState('busy');
        const res = await PostAction('/api/Auth/PasswordChange/Cancel', { refreshToken: token });
        if (!res?.success) { setError(res?.data?.message || t('SOMETHING_WENT_WRONG', 'Something went wrong.')); setState('error'); return; }
        setDevice(res.data?.deviceName || '');
        setState(res.data?.status === 'Applied' ? 'applied' : res.data?.status === 'Cancelled' ? 'cancelled' : 'done');
    };

    const ok = state === 'cancelled' || state === 'done';
    return (
        <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default' }}>
            <Box sx={{ position: 'fixed', top: 12, insetInlineEnd: 12 }}><LanguageSwitcher /></Box>
            <Paper elevation={0} sx={{ width: '100%', maxWidth: 440, p: { xs: 2.5, sm: 4 }, borderRadius: 3, border: '1px solid var(--app-border)' }}>
                <Stack
                    spacing={2}
                    sx={{
                        alignItems: "center",
                        textAlign: 'center'
                    }}>
                    <Box sx={{ color: ok ? 'success.main' : 'warning.main' }}>{ok ? <LuCircleCheck size={48} /> : <LuShieldAlert size={48} />}</Box>

                    {(state === 'ask' || state === 'busy') && (
                        <>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('PC_TITLE', 'Wasn’t you?')}</Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>{t('PC_TEXT', 'We will cancel the password change and sign out the device that asked for it.')}</Typography>
                            <Button variant="contained" color="error" size="large" fullWidth onClick={cancel} disabled={state === 'busy' || !token}>
                                {state === 'busy' ? <CircularProgress size={22} color="inherit" /> : t('PC_BTN', 'Cancel the password change')}
                            </Button>
                        </>
                    )}

                    {ok && (
                        <>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('PC_DONE_TITLE', 'Password change cancelled')}</Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {device
                                    ? t('PC_DONE_TEXT_DEVICE', 'Your password stays the same and {{device}} was signed out. Someone may know your password — we recommend choosing a new one now.', { device })
                                    : t('PC_DONE_TEXT', 'Your password stays the same. Someone may know your password — we recommend choosing a new one now.')}
                            </Typography>
                            <Button variant="contained" size="large" fullWidth onClick={() => setForgot(true)}>{t('UNDO_SET_PASSWORD', 'Set a new password')}</Button>
                        </>
                    )}

                    {state === 'applied' && (
                        <>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('PC_APPLIED_TITLE', 'This change already happened')}</Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>{t('PC_APPLIED_TEXT', 'If it wasn’t you, reset your password now with a code sent to your e-mail or phone — that signs out every device.')}</Typography>
                            <Button variant="contained" color="error" size="large" fullWidth onClick={() => setForgot(true)}>{t('RESET_PASSWORD_BTN', 'Reset your password')}</Button>
                        </>
                    )}

                    {state === 'error' && <Alert severity="error" sx={{ width: '100%', textAlign: 'start' }}>{error}</Alert>}

                    {(support?.supportPhone || support?.supportEmail) && (
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
                            {t('UNDO_SUPPORT', 'Need help? Contact support:')} <span className="ltr">{[support.supportPhone, support.supportEmail].filter(Boolean).join(' · ')}</span>
                        </Typography>
                    )}
                    <Button size="small" href="/login" sx={{ textTransform: 'none' }}>{t('BACK_TO_SIGN_IN', 'Back to sign in')}</Button>
                </Stack>
            </Paper>
            <ForgotPasswordModal open={forgot} onClose={() => setForgot(false)} />
        </Box>
    );
}
