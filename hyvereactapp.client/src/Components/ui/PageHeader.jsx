import { Box, Breadcrumbs, Chip, IconButton, Link as MuiLink, Tooltip, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft as LuArrowLeft, ChevronRight as LuChevronRight } from 'lucide-react';

/*
  PageHeader — consistent title block on every page.
    title, subtitle, icon, count (chip next to the title),
    breadcrumbs [{ label, to }], back (path or true → history back),
    actions (right-aligned buttons), children (extra row below, e.g. tabs/stats).
*/
export default function PageHeader({ title, subtitle, icon, count, breadcrumbs, back, actions, children }) {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const isRTL = i18n.language === 'ar';

    return (
        <Box className="ui-page-header">
            {breadcrumbs?.length > 0 && (
                <Breadcrumbs separator={<LuChevronRight style={{ fontSize: 16, transform: isRTL ? 'scaleX(-1)' : undefined }} />} sx={{ mb: 1, fontSize: 13 }}>
                    {breadcrumbs.map((b, i) =>
                        b.to && i < breadcrumbs.length - 1 ? (
                            <MuiLink key={i} component={Link} to={b.to} underline="hover" sx={{
                                color: "text.secondary"
                            }}>{b.label}</MuiLink>
                        ) : (
                            <Typography
                                key={i}
                                sx={{
                                    fontSize: 13,
                                    color: "text.primary",
                                    fontWeight: 600
                                }}>{b.label}</Typography>
                        ))}
                </Breadcrumbs>
            )}

            <Box className="ui-page-header-row">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    {back && (
                        <Tooltip title={t('BACK', 'Back')}>
                            <IconButton
                                onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
                                className="ui-back-btn"
                                aria-label={t('BACK', 'Back')}
                            >
                                <LuArrowLeft style={{ transform: isRTL ? 'scaleX(-1)' : undefined }} />
                            </IconButton>
                        </Tooltip>
                    )}
                    {icon && <Box className="ui-page-icon">{icon}</Box>}
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Typography component="h1" className="ui-page-title">{title}</Typography>
                            {count != null && <Chip size="small" label={count} className="ui-count-chip" />}
                        </Box>
                        {subtitle && <Typography className="ui-page-subtitle">{subtitle}</Typography>}
                    </Box>
                </Box>
                {actions && <Box className="ui-page-actions">{actions}</Box>}
            </Box>
            {children}
        </Box>
    );
}
