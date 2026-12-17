import React from 'react';
import {
    Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, IconButton,
    Fade, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../ConfirmDialog';
import { X as LuX } from 'lucide-react';

const SlideUp = React.forwardRef(function SlideUp(props, ref) {
    return <Fade ref={ref} {...props} />;
});

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || '');

/*
  Modal — the standard dialog shell (Pro form-modal style).
    open, onClose, title, subtitle, icon, children
    mode              → 'add' | 'edit' — shows a NEW / EDITING badge
    dirty             → shows "Unsaved changes" and asks before discarding
    onSubmit          → primary button (async supported — spinner + "Saving…"), also Ctrl/⌘+Enter
    submitText, cancelText, submitColor, submitDisabled, loading
    footerStart       → node on the left of the footer (e.g. a Delete button)
    actions           → fully custom footer
    maxWidth (xs|sm|md|lg|xl), fullScreenOnMobile (default true), hideFooter
*/
export default function Modal({
    open, onClose, title, subtitle, icon, children, mode, dirty = false,
    actions, onSubmit, submitText, cancelText, submitColor = 'primary', submitDisabled,
    loading: loadingProp, maxWidth = 'sm', fullScreenOnMobile = true, hideFooter = false,
    disableBackdropClose = false, footerStart,
}) {
    const { t } = useTranslation();
    const theme = useTheme();
    const confirm = useConfirm();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [busy, setBusy] = React.useState(false);
    const loading = loadingProp || busy;

    const handleSubmit = React.useCallback(async () => {
        if (!onSubmit || loading || submitDisabled) return;
        try {
            setBusy(true);
            await onSubmit();
        } finally {
            setBusy(false);
        }
    }, [onSubmit, loading, submitDisabled]);

    const requestClose = async (reason) => {
        if (loading) return;
        if (disableBackdropClose && reason === 'backdropClick') return;
        if (dirty) {
            const ok = await confirm({
                title: t('DISCARD_CHANGES_TITLE', 'Discard changes?'),
                message: t('DISCARD_CHANGES_DESC', 'You have unsaved changes. They will be lost.'),
                confirmText: t('DISCARD', 'Discard'),
                cancelText: t('KEEP_EDITING', 'Keep editing'),
                variant: 'warning',
            });
            if (!ok) return;
        }
        onClose?.();
    };

    const onKeyDown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && onSubmit) {
            e.preventDefault();
            handleSubmit();
        }
    };

    return (
        <Dialog
            open={!!open}
            onClose={(e, reason) => requestClose(reason)}
            fullWidth
            maxWidth={maxWidth}
            fullScreen={fullScreenOnMobile && isMobile}
            slots={{ transition: SlideUp }}
            className="ui-modal"
            onKeyDown={onKeyDown}
        >
            <Box className="ui-modal-head">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    {icon && <Box className="ui-modal-icon">{icon}</Box>}
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Typography className="ui-modal-title">{title}</Typography>
                            {mode && (
                                <span className={`ui-mode-badge ${mode === 'edit' ? 'edit' : 'add'}`}>
                                    {mode === 'edit' ? t('MODE_EDITING', 'Editing') : t('MODE_NEW', 'New')}
                                </span>
                            )}
                        </Box>
                        {subtitle && <Typography className="ui-modal-sub">{subtitle}</Typography>}
                    </Box>
                </Box>
                <IconButton onClick={() => requestClose('closeButton')} size="small" aria-label={t('CLOSE', 'Close')} disabled={loading}>
                    <LuX />
                </IconButton>
            </Box>

            <DialogContent className="ui-modal-body">{children}</DialogContent>

            {!hideFooter && (
                <DialogActions className="ui-modal-foot">
                    {actions ?? (
                        <>
                            <Box className="ui-modal-foot-start">
                                {footerStart}
                                {dirty ? (
                                    <span className="ui-unsaved"><span className="dot" />{t('UNSAVED_CHANGES', 'Unsaved changes')}</span>
                                ) : onSubmit && !isMobile ? (
                                    <span className="ui-kbd-hint">
                                        <kbd>{isMac ? '⌘' : 'Ctrl'}</kbd> + <kbd>Enter</kbd> {t('TO_SAVE', 'to save')}
                                    </span>
                                ) : null}
                            </Box>
                            <Button onClick={() => requestClose('cancel')} color="inherit" variant="outlined" disabled={loading}>
                                {cancelText || t('CANCEL')}
                            </Button>
                            {onSubmit && (
                                <Button
                                    variant="contained"
                                    color={submitColor}
                                    onClick={handleSubmit}
                                    disabled={submitDisabled || loading}
                                    startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}
                                    sx={{ minWidth: 130 }}
                                >
                                    {loading ? t('SAVING', 'Saving…') : (submitText || t('SAVE', 'Save'))}
                                </Button>
                            )}
                        </>
                    )}
                </DialogActions>
            )}
        </Dialog>
    );
}
