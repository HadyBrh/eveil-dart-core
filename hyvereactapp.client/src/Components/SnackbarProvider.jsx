/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { CircleAlert as LuCircleAlert, CircleCheck as LuCircleCheck, Info as LuInfo, TriangleAlert as LuTriangleAlert, X as LuX } from 'lucide-react';

/*
  Toast notifications (stacking, animated, auto-dismiss with a progress bar,
  pause on hover). Keeps the original API so every existing call still works:

      const { showMessage, toast } = useSnackbar();
      showMessage('Saved', 'success');                         // old style
      showMessage('Could not save', 'error', { title: 'Oops' }); // with title
      toast.success('Saved');  toast.error(err);                // shorthand
*/

const SnackbarContext = createContext({ showMessage: () => {}, toast: {} });
export const useSnackbar = () => useContext(SnackbarContext);

const ICONS = {
    success: <LuCircleCheck />,
    error: <LuCircleAlert />,
    warning: <LuTriangleAlert />,
    info: <LuInfo />,
};

const DEFAULT_TITLES = {
    success: ['TOAST_SUCCESS', 'Success'],
    error: ['TOAST_ERROR', 'Something went wrong'],
    warning: ['TOAST_WARNING', 'Heads up'],
    info: ['TOAST_INFO', 'Info'],
};

const toText = (m) => {
    if (m == null) return '';
    if (typeof m === 'string') return m;
    if (m.message) return m.message;
    if (Array.isArray(m.errors)) return m.errors.join(', ');
    if (m.title) return m.title;
    try { return JSON.stringify(m); } catch { return String(m); }
};

let nextId = 1;

function Toast({ item, onClose }) {
    const { t } = useTranslation();
    const [leaving, setLeaving] = useState(false);
    const [paused, setPaused] = useState(false);
    const timer = useRef(null);
    const remaining = useRef(item.duration);
    const started = useRef(Date.now());

    const close = useCallback(() => {
        setLeaving(true);
        setTimeout(() => onClose(item.id), 220);
    }, [item.id, onClose]);

    React.useEffect(() => {
        if (paused || !item.duration) return undefined;
        started.current = Date.now();
        timer.current = setTimeout(close, remaining.current);
        return () => {
            clearTimeout(timer.current);
            remaining.current -= Date.now() - started.current;
        };
    }, [paused, close, item.duration]);

    const [tk, tdef] = DEFAULT_TITLES[item.severity] || DEFAULT_TITLES.info;

    return (
        <Box
            role={item.severity === 'error' ? 'alert' : 'status'}
            className={`ui-toast ui-toast-${item.severity}${leaving ? ' leaving' : ''}`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
        >
            <Box className="ui-toast-icon">{ICONS[item.severity] || ICONS.info}</Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography className="ui-toast-title">
                    {item.title || t(tk, tdef)}
                    {item.count > 1 && <span className="ui-toast-count">×{item.count}</span>}
                </Typography>
                {item.message && <Typography className="ui-toast-msg">{item.message}</Typography>}
            </Box>
            <IconButton size="small" onClick={close} aria-label={t('CLOSE', 'Close')} sx={{ alignSelf: 'flex-start', mt: -0.5 }}>
                <LuX style={{ fontSize: 16 }} />
            </IconButton>
            {item.duration > 0 && (
                <span
                    className="ui-toast-progress"
                    style={{ animationDuration: `${item.duration}ms`, animationPlayState: paused ? 'paused' : 'running' }}
                />
            )}
        </Box>
    );
}

export const SnackbarProvider = ({ children }) => {
    const [items, setItems] = useState([]);

    const remove = useCallback((id) => setItems(prev => prev.filter(i => i.id !== id)), []);

    const showMessage = useCallback((message, severity = 'success', opts = {}) => {
        const text = toText(message);
        const item = {
            id: nextId++,
            message: text,
            severity,
            title: opts.title,
            duration: opts.duration ?? ({ success: 4000, info: 5000, warning: 6500, error: 8000 }[severity] || 4000),
        };
        // A repeat of a visible toast bumps its "×N" counter (and restarts its timer)
        // instead of stacking a duplicate; at most 5 toasts are visible.
        setItems(prev => {
            const dup = prev.find(p => p.message === text && p.severity === severity);
            if (dup) return prev.map(p => (p === dup ? { ...item, count: (dup.count || 1) + 1 } : p));
            return [...prev, item].slice(-5);
        });
    }, []);

    const toast = useMemo(() => ({
        success: (m, o) => showMessage(m, 'success', o),
        error: (m, o) => showMessage(m, 'error', o),
        warning: (m, o) => showMessage(m, 'warning', o),
        info: (m, o) => showMessage(m, 'info', o),
    }), [showMessage]);

    const value = useMemo(() => ({ showMessage, toast }), [showMessage, toast]);

    return (
        <SnackbarContext.Provider value={value}>
            {children}
            <Box className="ui-toast-stack" aria-live="polite">
                {items.map(item => <Toast key={item.id} item={item} onClose={remove} />)}
            </Box>
        </SnackbarContext.Provider>
    );
};
