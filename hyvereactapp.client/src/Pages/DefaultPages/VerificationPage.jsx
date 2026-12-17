import React, { useState } from 'react';
import {
    Box,
    Button,
    TextField,
    Typography,
    Paper,
    Stack,
    Divider,
    CircularProgress,
} from '@mui/material';
import MarkEmailReadIcon from '@mui/icons-material/MarkEmailRead';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../../Components/LanguageSwitcher";
import Footer from '../../Components/Footer';
import { useUser } from '../../Context/UserContext';
import { encryptData, decryptData } from '../../Utilities/CryptoUtility';
import { PostAction } from '../../Services/ApiService';
import useCountdown, { formatCountdown } from '../../Utilities/useCountdown';

export default function VerificationPage({ onLoginSuccess }) {
    const navigate = useNavigate();
    const location = useLocation();
    const { refreshUser } = useUser();
    const { t } = useTranslation();

    const {
        needEmailConfirmation,
        needPhoneConfirmation,
        twoFactorChannel,
        id,
        next,
        rememberMe,
    } = location.state || {};

    const RESEND_SECONDS = 60;

    // Resend countdowns: 60 s after each code, or the exact wait the server gives when the
    // code limits (Settings → Verification code limits) are reached.
    const [emailCountdown, startEmailCountdown] = useCountdown(RESEND_SECONDS);
    const [phoneCountdown, startPhoneCountdown] = useCountdown(RESEND_SECONDS);

    const canResendEmail = emailCountdown === 0;
    const canResendPhone = phoneCountdown === 0;

    const [emailCode, setEmailCode] = useState('');
    const [phoneCode, setPhoneCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // After a resend: the server's resendAfterSeconds; when limited: its retryAfterSeconds.
    const applyResendResult = (result, start) => {
        if (!result.success) {
            if (result.data?.retryAfterSeconds) start(result.data.retryAfterSeconds);
            setError(result.error);
            return;
        }
        let after = RESEND_SECONDS;
        try { after = decryptData(result.data)?.resendAfterSeconds ?? RESEND_SECONDS; } catch { /* keep default */ }
        start(after);
    };


    const resendEmail = async () => {
        setLoading(true);
        setError(null);

        const encrypted = encryptData({
            userId: id,
            resendEmail: true,
            resendPhone: false,
        });
        var result = await PostAction("/api/account/resend-verification-code", { Data1: encrypted });
        applyResendResult(result, startEmailCountdown);
        setLoading(false);
    };

    const resendPhone = async () => {
        setLoading(true);
        setError(null);

        const encrypted = encryptData({
            userId: id,
            resendEmail: false,
            resendPhone: true,
        });
        var result = await PostAction("/api/account/resend-verification-code", { Data1: encrypted });
        applyResendResult(result, startPhoneCountdown);
        setLoading(false);
    };


    const handleVerify = async () => {
        setLoading(true);
        setError(null);
        const encryptedPayload = encryptData({
            userId: id,
            emailCode: needEmailConfirmation ? emailCode : null,
            phoneCode: needPhoneConfirmation ? phoneCode : null,
            // Echo the login channel so the server can enforce the right factor for
            // TwoFactorMode = Based on Login Type.
            twoFactorChannel: twoFactorChannel || null,
            rememberMe: rememberMe !== false,
            context: {
                platform: "React",
                deviceType: "Web",
                os: navigator.platform,
                browser: navigator.userAgent,
            }
        });

        const result = await PostAction("/api/account/verify", { Data1: encryptedPayload });
        if (!result.success) {
            setError(result.error);
            setLoading(false);
            return;
        }
        const decrypted = decryptData(result.data);
        if (decrypted.authenticated) {
            if (onLoginSuccess) {
                await onLoginSuccess();
                await refreshUser();
                navigate(typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard', { replace: true });
            }
        } else {
            setError(decrypted.error)
        }
        setLoading(false);
    };

    const isSubmitDisabled =
        loading ||
        (needEmailConfirmation && !emailCode) ||
        (needPhoneConfirmation && !phoneCode);

    return (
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
                zIndex: 1200,
            }}
        >
            <Box
                sx={{
                    position: 'absolute',
                    top: 16,
                    right: 16,
                    zIndex: 1300,
                }}
            >
                <LanguageSwitcher />
            </Box>

            <Paper
                elevation={0}
                sx={{
                    width: '100%',
                    maxWidth: 420,
                    p: { xs: 3, sm: 4 },
                    borderRadius: 3,
                }}
            >
                <Stack spacing={3}>
                    {/* Header */}
                    <Box sx={{
                        textAlign: "center"
                    }}>
                        <VerifiedUserIcon color="primary" sx={{ fontSize: 48 }} />
                        <Typography
                            variant="h5"
                            sx={{
                                fontWeight: 600,
                                mt: 1
                            }}>
                            {t('VERIFY_PAGE_TITLE')}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mt: 1
                            }}>
                            {t('VERIFY_PAGE_DESCRIPTION')}
                        </Typography>
                    </Box>

                    <Divider />

                    {/* Email verification */}
                    {needEmailConfirmation && (
                        <Box>
                            <Stack
                                direction="row"
                                spacing={1}
                                sx={{
                                    alignItems: "center",
                                    mb: 1
                                }}>
                                <MarkEmailReadIcon color="primary" />
                                <Typography sx={{
                                    fontWeight: 500
                                }}>
                                    {t('EMAIL_VERIFICATION')}
                                </Typography>
                            </Stack>

                            <TextField
                                fullWidth
                                label={t('EMAIL_VERIFICATION_INPUT_LABEL')}
                                placeholder={t('EMAIL_VERIFICATION_INPUT_PLACEHOLDER')}
                                value={emailCode}
                                onChange={(e) => setEmailCode(e.target.value)}
                            />
                        </Box>
                    )}

                    {/* Phone verification */}
                    {needPhoneConfirmation && (
                        <Box>
                            <Stack
                                direction="row"
                                spacing={1}
                                sx={{
                                    alignItems: "center",
                                    mb: 1
                                }}>
                                <PhoneIphoneIcon color="primary" />
                                <Typography sx={{
                                    fontWeight: 500
                                }}>
                                    {t('PHONE_VERIFICATION')}
                                </Typography>
                            </Stack>

                            <TextField
                                fullWidth
                                label={t('PHONE_VERIFICATION_INPUT_LABEL')}
                                placeholder={t('PHONE_VERIFICATION_INPUT_PLACEHOLDER')}
                                value={phoneCode}
                                onChange={(e) => setPhoneCode(e.target.value)}
                            />
                        </Box>
                    )}

                    {/* Error */}
                    {error && (
                        <Typography color="error" variant="body2">
                            {error}
                        </Typography>
                    )}

                    {/* Action */}
                    <Button
                        variant="contained"
                        size="large"
                        disabled={isSubmitDisabled}
                        onClick={handleVerify}
                        sx={{ height: 48 }}
                    >
                        {loading ? (
                            <CircularProgress size={24} color="inherit" />
                        ) : (
                                t('VERIFY_AND_CONTINUE')
                        )}
                    </Button>

                    {/* Footer note */}
                    <Box sx={{
                        textAlign: "center"
                    }}>
                        {needEmailConfirmation && (
                            <Button
                                size="small"
                                disabled={!canResendEmail}
                                onClick={resendEmail}
                                sx={{ textTransform: 'none', mr: 1 }}
                            >
                                {canResendEmail
                                    ? t('RESEND_EMAIL')
                                    : t('RESEND_EMAIL_IN_TIME', 'Resend email in {{time}}', { time: formatCountdown(emailCountdown) }) }
                            </Button>
                        )}

                        {needPhoneConfirmation && (
                            <Button
                                size="small"
                                disabled={!canResendPhone}
                                onClick={resendPhone}
                                sx={{ textTransform: 'none' }}
                            >
                                {canResendPhone
                                    ? t('RESEND_SMS')
                                    : t('RESEND_PHONE_IN_TIME', 'Resend SMS code in {{time}}', { time: formatCountdown(phoneCountdown) }) }
                            </Button>
                        )}
                    </Box>

                </Stack>
            </Paper>

            <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
                <Footer />
            </Box>
        </Box>
    );
}
