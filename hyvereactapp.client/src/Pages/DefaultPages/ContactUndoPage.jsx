import { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { CircleCheck as LuCircleCheck, ShieldAlert as LuShieldAlert } from 'lucide-react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { PostAction } from '../../Services/ApiService';
import ForgotPasswordModal from '../../Components/ForgotPasswordModal';
import LanguageSwitcher from '../../Components/LanguageSwitcher';

/*
  "Not you? Undo" — opened from the security alert sent to the OLD e-mail / phone after a
  contact change. Undoing needs a button press (link previews in chat / mail apps open
  links by themselves). Undo restores the old contact, signs out every device and removes the
  password, so the owner sets a new one with a code sent to the restored contact.
*/
export default function ContactUndoPage() {
    const { t } = useTranslation();
    const token = new URLSearchParams(window.location.search).get('token') || '';
    const [state, setState] = useState('ask'); // ask | busy | reverted | cancelled | error
    const [error, setError] = useState('');
    const [forgot, setForgot] = useState(false);
    const [support, setSupport] = useState(null);

    useEffect(() => {
        axios.get('/api/Setting/Public').then((r) => setSupport(r?.data || null)).catch(() => {});
    }, []);

    const undo = async () => {
        setState('busy');
        const res = await PostAction('/api/ContactChange/Undo', { token });
        if (!res?.success) { setError(typeof res?.error === 'string' ? res.error : t('SOMETHING_WENT_WRONG', 'Something went wrong.')); setState('error'); return; }
        setState(res.data?.done === 'Cancelled' ? 'cancelled' : 'reverted');
    };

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
                    <Box sx={{ color: state === 'reverted' || state === 'cancelled' ? 'success.main' : 'warning.main', '& svg': { width: 48, height: 48 } }}>
                        {state === 'reverted' || state === 'cancelled' ? <LuCircleCheck size={48} /> : <LuShieldAlert size={48} />}
                    </Box>

                    {(state === 'ask' || state === 'busy') && (
                        <>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('UNDO_TITLE', 'Wasn’t you?')}</Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>{t('UNDO_TEXT', 'We will put your previous e-mail or phone back, sign out every device and ask you to choose a new password.')}</Typography>
                            <Button variant="contained" color="error" size="large" fullWidth onClick={undo} disabled={state === 'busy' || !token}>
                                {state === 'busy' ? <CircularProgress size={22} color="inherit" /> : t('UNDO_BTN', 'Undo the change and secure my account')}
                            </Button>
                        </>
                    )}

                    {state === 'reverted' && (
                        <>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('UNDO_DONE_TITLE', 'Your account is secured')}</Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>{t('UNDO_DONE_TEXT', 'Your previous contact is back and every device was signed out. Choose a new password now — the code is sent to your previous contact.')}</Typography>
                            <Button variant="contained" size="large" fullWidth onClick={() => setForgot(true)}>{t('UNDO_SET_PASSWORD', 'Set a new password')}</Button>
                        </>
                    )}

                    {state === 'cancelled' && (
                        <>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('UNDO_CANCELLED_TITLE', 'Change cancelled')}</Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>{t('UNDO_CANCELLED_TEXT', 'The requested change will not happen. We recommend changing your password.')}</Typography>
                            <Button variant="contained" size="large" fullWidth onClick={() => setForgot(true)}>{t('UNDO_SET_PASSWORD', 'Set a new password')}</Button>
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
