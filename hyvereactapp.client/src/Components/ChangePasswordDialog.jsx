import React, { useState } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Typography,
    Stack,
    IconButton,
    InputAdornment,
    CircularProgress,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { encryptData } from '../Utilities/CryptoUtility';
import { PostAction } from '../Services/ApiService';
import { useSnackbar } from './SnackbarProvider';
import { withStepUp } from '../Services/stepUp';

// Self-service password change for the logged-in user: "confirm it's you" (a code to the owner's
// e-mail / phone), the current password, then the new one. From a sign-in younger than 24 h the
// change waits 24 h (the owner is alerted and can cancel). Payload is encrypted like the auth flows.
export default function ChangePasswordDialog({ open, onClose, onChanged }) {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPasswords, setShowPasswords] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const resetState = () => {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowPasswords(false);
        setError(null);
        setLoading(false);
    };

    const handleClose = () => {
        resetState();
        onClose();
    };

    const handleSubmit = async () => {
        setError(null);

        if (newPassword !== confirmPassword) {
            setError(t('PASSWORDS_DO_NOT_MATCH'));
            return;
        }

        setLoading(true);
        const result = await withStepUp(() => PostAction('/api/account/ChangeMyPassword', { Data1: encryptData({ currentPassword, newPassword }) }));
        setLoading(false);
        if (result?.cancelled) return;

        if (!result.success) {
            setError(result?.data?.message || (typeof result.error === 'string' ? result.error : t('SOMETHING_WENT_WRONG')));
            return;
        }

        if (result.data?.pending) {
            // new sign-in → waits (the owner can cancel it from the alert or the profile)
            showMessage(result.data.message || t('PASSWORD_CHANGE_PENDING', 'Your new password takes effect on {{time}}.', { time: result.data.appliesAt }), 'info');
        } else {
            showMessage(t('PASSWORD_CHANGED'), 'success');
        }
        onChanged?.();
        handleClose();
    };

    const revealAdornment = (
        <InputAdornment position="end">
            <IconButton onClick={() => setShowPasswords((s) => !s)} edge="end">
                {showPasswords ? <VisibilityOff /> : <Visibility />}
            </IconButton>
        </InputAdornment>
    );

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
            <DialogTitle>{t('CHANGE_PASSWORD')}</DialogTitle>

            <DialogContent>
                <Stack spacing={2} sx={{
                    mt: 1
                }}>
                    <TextField
                        label={t('CURRENT_PASSWORD')}
                        type={showPasswords ? 'text' : 'password'}
                        fullWidth
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        slotProps={{
                            input: { endAdornment: revealAdornment }
                        }}
                    />
                    <TextField
                        label={t('NEW_PASSWORD')}
                        type={showPasswords ? 'text' : 'password'}
                        fullWidth
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        slotProps={{
                            input: { endAdornment: revealAdornment }
                        }}
                    />
                    <TextField
                        label={t('CONFIRM_NEW_PASSWORD')}
                        type={showPasswords ? 'text' : 'password'}
                        fullWidth
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        slotProps={{
                            input: { endAdornment: revealAdornment }
                        }}
                    />

                    {error && (
                        <Typography color="error" variant="body2">
                            {error}
                        </Typography>
                    )}
                </Stack>
            </DialogContent>

            <DialogActions>
                <Button onClick={handleClose}>{t('CANCEL')}</Button>
                <Button
                    variant="contained"
                    onClick={handleSubmit}
                    disabled={loading || !currentPassword || !newPassword || !confirmPassword}
                >
                    {loading ? <CircularProgress size={20} color="inherit" /> : t('SAVE')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
