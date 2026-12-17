import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import i18n from '../../i18n/i18n';
import { TriangleAlert as LuTriangleAlert } from 'lucide-react';

/*
  ErrorBoundary — catches render errors in a page so the rest of the app
  (sidebar, top bar) keeps working, and shows what went wrong instead of a
  blank white screen. `resetKey` (e.g. the route) clears the error on navigation.
*/
export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, info) {
        console.error('[ErrorBoundary]', error, info?.componentStack);
    }

    componentDidUpdate(prev) {
        if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
    }

    render() {
        const { error } = this.state;
        if (!error) return this.props.children;
        const t = i18n.t.bind(i18n);
        return (
            <Box className="ui-card" sx={{ maxWidth: 560, mx: 'auto', mt: 6, p: 4, textAlign: 'center' }}>
                <Box className="ui-confirm-icon ui-confirm-error"><LuTriangleAlert /></Box>
                <Typography
                    variant="h6"
                    sx={{
                        fontWeight: 700,
                        mt: 2
                    }}>
                    {t('PAGE_ERROR_TITLE', 'This page ran into a problem')}
                </Typography>
                <Typography
                    variant="body2"
                    sx={{
                        color: "text.secondary",
                        mt: 1
                    }}>
                    {t('PAGE_ERROR_DESC', 'The rest of the app still works. Try again, or go back to the dashboard.')}
                </Typography>
                <Box component="pre" className="ui-mono" sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'var(--tone-down-bg)', color: 'var(--tone-down-fg)', whiteSpace: 'pre-wrap', textAlign: 'start', fontSize: 12 }}>
                    {String(error?.message || error)}
                </Box>
                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: 2 }}>
                    <Button variant="outlined" color="inherit" href="/dashboard">{t('DASHBOARD', 'Dashboard')}</Button>
                    <Button variant="contained" onClick={() => this.setState({ error: null })}>{t('TRY_AGAIN', 'Try again')}</Button>
                </Box>
            </Box>
        );
    }
}
