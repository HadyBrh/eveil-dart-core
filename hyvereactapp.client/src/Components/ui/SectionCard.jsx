import { Box, Typography } from '@mui/material';

// Titled content card — the standard container for detail pages and forms.
export default function SectionCard({ title, subtitle, icon, action, children, noPadding = false, sx, className = '' }) {
    return (
        <Box className={`ui-card ${className}`} sx={sx}>
            {(title || action) && (
                <Box className="ui-card-head">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                        {icon && <Box className="ui-card-icon">{icon}</Box>}
                        <Box sx={{ minWidth: 0 }}>
                            {title && <Typography className="ui-card-title">{title}</Typography>}
                            {subtitle && <Typography className="ui-card-sub">{subtitle}</Typography>}
                        </Box>
                    </Box>
                    {action}
                </Box>
            )}
            <Box className={noPadding ? '' : 'ui-card-body'}>{children}</Box>
        </Box>
    );
}
