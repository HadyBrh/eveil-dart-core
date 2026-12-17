import React, { useState } from 'react';
import { Box, Button, Collapse, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { PostAction } from '../Services/ApiService';
import { useSnackbar } from './SnackbarProvider';
import Modal from './ui/Modal';
import { CircleAlert as LuCircleAlert, FilePen as LuFilePen, KeyRound as LuKeyRound } from 'lucide-react';

/*
  FormDialog — the add / edit modal used by HyvePage, built on the shared Modal:
  NEW / EDITING badge, unsaved-changes guard, Ctrl+Enter to save, inline error box.
  On the Users page (edit mode) it also offers an admin "change password" section.
*/
const FormDialog = ({ open, title, onClose, onSubmit, children, errors, isEdit, id, dirty, maxWidth = 'md', readOnly = false, icon }) => {
    const { showMessage } = useSnackbar();
    const { t } = useTranslation();
    const [pw, setPw] = useState({ password: '', confirmPassword: '' });
    const [pwErrors, setPwErrors] = useState({});
    const [pwOpen, setPwOpen] = useState(false);

    const showPasswordSection = window.location.pathname === '/users' && isEdit && !readOnly;

    const validatePassword = () => {
        const v = {};
        const re = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
        if (!pw.password) v.password = t('ERR_PASSWORD_REQUIRED');
        else if (!re.test(pw.password)) v.password = t('ERR_PASSWORD_COMPLEXITY');
        if (!pw.confirmPassword) v.confirmPassword = t('ERR_CONFIRM_PASSWORD_REQUIRED');
        else if (pw.confirmPassword !== pw.password) v.confirmPassword = t('ERR_CONFIRM_PASSWORD_NOT_MATCH');
        return v;
    };

    const changePassword = async () => {
        const v = validatePassword();
        setPwErrors(v);
        if (Object.keys(v).length) return;
        const response = await PostAction('/api/Account/ChangePassword', { userId: id, newPassword: pw.password });
        if (!response.success) {
            const msg = response.error?.errors?.[0] || response.error || 'Password change failed.';
            setPwErrors({ message: msg });
            showMessage(msg, 'error');
        } else {
            showMessage(t('PASSWORD_CHANGED'), 'success');
            setPw({ password: '', confirmPassword: '' });
            setPwErrors({});
            setPwOpen(false);
        }
    };

    const close = () => {
        setPw({ password: '', confirmPassword: '' });
        setPwErrors({});
        setPwOpen(false);
        onClose();
    };

    return (
        <Modal
            open={open}
            onClose={close}
            title={readOnly ? title : `${isEdit ? t('EDIT') : t('ADD')} ${title}`}
            subtitle={isEdit && id != null ? `#${id}` : undefined}
            icon={icon || <LuFilePen />}
            mode={readOnly ? undefined : isEdit ? 'edit' : 'add'}
            dirty={!readOnly && dirty}
            onSubmit={readOnly ? undefined : onSubmit}
            submitText={isEdit ? t('UPDATE') : t('CREATE')}
            cancelText={readOnly ? t('CLOSE', 'Close') : undefined}
            maxWidth={maxWidth}
        >
            {children}

            {errors?.message && (
                <Box className="ui-form-error">
                    <LuCircleAlert />
                    <span>{errors.message}</span>
                </Box>
            )}

            {showPasswordSection && (
                <Box className="ui-card" sx={{ mt: 2 }}>
                    <Box className="ui-card-head" sx={{ cursor: 'pointer' }} onClick={() => setPwOpen(o => !o)}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                            <Box className="ui-card-icon"><LuKeyRound /></Box>
                            <span className="ui-card-title">{t('CHANGE_PASSWORD')}</span>
                        </Box>
                        <Button size="small" variant="text">{pwOpen ? t('HIDE', 'Hide') : t('CHANGE', 'Change')}</Button>
                    </Box>
                    <Collapse in={pwOpen}>
                        <Box className="ui-card-body" sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                            <TextField
                                fullWidth
                                label={t('NEW_PASSWORD')}
                                type="password"
                                autoComplete="new-password"
                                value={pw.password}
                                onChange={(e) => setPw({ ...pw, password: e.target.value })}
                                error={!!pwErrors.password}
                                helperText={pwErrors.password}
                            />
                            <TextField
                                fullWidth
                                label={t('CONFIRM_NEW_PASSWORD')}
                                type="password"
                                autoComplete="new-password"
                                value={pw.confirmPassword}
                                onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })}
                                error={!!pwErrors.confirmPassword}
                                helperText={pwErrors.confirmPassword}
                            />
                            {pwErrors.message && <Box className="ui-form-error" sx={{ gridColumn: '1 / -1', mt: 0 }}>{pwErrors.message}</Box>}
                            <Box sx={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                                <Button variant="contained" onClick={changePassword} startIcon={<LuKeyRound />}>{t('CHANGE_PASSWORD')}</Button>
                            </Box>
                        </Box>
                    </Collapse>
                </Box>
            )}
        </Modal>
    );
};

export default FormDialog;
