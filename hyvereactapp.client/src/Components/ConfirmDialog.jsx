/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, Fade, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { CircleCheck as LuCircleCheck, Info as LuInfo, Trash2 as LuTrash2, TriangleAlert as LuTriangleAlert } from 'lucide-react';

const Grow = React.forwardRef(function Grow(props, ref) {
    return <Fade ref={ref} {...props} />;
});

// When no variant is given, pick the tone from the wording (like the Pro confirm).
const guessVariant = (text) => {
    const s = String(text || '').toLowerCase();
    if (/(delete|remove|disable|revoke|reset|cancel|حذف|إزالة|تعطيل|إلغاء)/.test(s)) return 'danger';
    if (/(enable|restore|approve|publish|activate|تفعيل|استعادة|موافقة)/.test(s)) return 'success';
    if (/(import|sync|send|overwrite|استيراد|إرسال)/.test(s)) return 'warning';
    return 'info';
};

const VARIANTS = {
    danger: { color: 'error', icon: <LuTrash2 /> },
    warning: { color: 'warning', icon: <LuTriangleAlert /> },
    info: { color: 'primary', icon: <LuInfo /> },
    success: { color: 'success', icon: <LuCircleCheck /> },
};

/*
  ConfirmDialog — centered, icon-led confirmation.
  Backwards compatible with the old props (open, onClose, onConfirm, title, message).
  New: variant (danger|warning|info|success, default danger), confirmText, cancelText,
       details (extra node, e.g. the record name), icon.
  If onConfirm returns a promise the button shows a spinner until it settles.
*/
const ConfirmDialog = ({
    open, onClose, onConfirm, title, message, variant,
    confirmText, cancelText, details, icon,
}) => {
    const { t } = useTranslation();
    const [busy, setBusy] = useState(false);
    const titleText = typeof title === 'string' ? t(title) : title;
    const v = VARIANTS[variant || guessVariant(typeof titleText === 'string' ? titleText : '')] || VARIANTS.info;

    const confirm = async () => {
        try {
            setBusy(true);
            await onConfirm?.();
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog
            open={!!open}
            onClose={busy ? undefined : onClose}
            maxWidth="xs"
            fullWidth
            slots={{ transition: Grow }}
            className={`ui-confirm ui-confirm-tone-${v.color}`}
        >
            <DialogContent sx={{ pt: 2.5, pb: 1, px: 2.5, display: 'flex', gap: 1.75, alignItems: 'flex-start' }}>
                <Box className={`ui-confirm-icon ui-confirm-${v.color}`}>{icon || v.icon}</Box>
                <Box sx={{ flex: 1, minWidth: 0, pt: 0.5 }}>
                <Typography sx={{ fontSize: 15.5, fontWeight: 600, mb: 0.5, color: 'text.primary' }}>
                    {titleText || t('ARE_YOU_SURE', 'Are you sure?')}
                </Typography>
                {message && (
                    <Typography
                        sx={{
                            color: "text.secondary",
                            fontSize: 13.5
                        }}>
                        {typeof message === 'string' ? t(message) : message}
                    </Typography>
                )}
                {details && (
                    <Box className="ui-confirm-details">
                        {Array.isArray(details) ? (
                            <>
                                {details.slice(0, 4).map((d, i) => <div key={i} className="ui-confirm-subject">{d}</div>)}
                                {details.length > 4 && (
                                    <div className="ui-confirm-more">{t('N_MORE', '+{{count}} more', { count: details.length - 4 })}</div>
                                )}
                            </>
                        ) : details}
                    </Box>
                )}
                </Box>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, pb: 2.5, pt: 2, gap: 1 }}>
                <Button variant="outlined" color="inherit" onClick={onClose} disabled={busy} autoFocus={v.color === 'error'}>
                    {cancelText || t('CANCEL')}
                </Button>
                <Button
                    variant="contained"
                    color={v.color}
                    onClick={confirm}
                    disabled={busy}
                    startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}
                    autoFocus={v.color !== 'error'}
                >
                    {confirmText || t('CONFIRM')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ConfirmDialog;

/* ---------------------------------------------------------------------------
   useConfirm() — promise-based confirmations without per-page dialog state:

       const confirm = useConfirm();
       if (await confirm({ title: '…', message: '…', variant: 'danger' })) { … }
--------------------------------------------------------------------------- */
const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
    const [opts, setOpts] = useState(null);
    const resolver = useRef(null);

    const confirm = useCallback((options) => new Promise((resolve) => {
        resolver.current = resolve;
        setOpts(options || {});
    }), []);

    const finish = (value) => {
        resolver.current?.(value);
        resolver.current = null;
        setOpts(null);
    };

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            <ConfirmDialog
                open={!!opts}
                {...(opts || {})}
                onClose={() => finish(false)}
                onConfirm={() => finish(true)}
            />
        </ConfirmContext.Provider>
    );
}

export const useConfirm = () => {
    const ctx = useContext(ConfirmContext);
    // Falls back to the browser dialog if used outside the provider (should not happen).
    return ctx || ((o) => Promise.resolve(window.confirm(o?.message || o?.title || '')));
};
