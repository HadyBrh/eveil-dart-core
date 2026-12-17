import { Box, Skeleton, Typography } from '@mui/material';
import { ArrowDown as LuArrowDown, ArrowUp as LuArrowUp } from 'lucide-react';

/*
  StatCard — KPI tile.
    label, value, icon, color (success|warning|error|info|primary),
    delta (number %, optional), caption, onClick, loading
*/
export default function StatCard({ label, value, icon, color = 'primary', delta, caption, onClick, loading, active }) {
    const up = delta != null && delta >= 0;
    return (
        <Box
            className={`ui-stat ui-stat-${color}${onClick ? ' clickable' : ''}${active ? ' active' : ''}`}
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(); } : undefined}
        >
            <Box className="ui-stat-top">
                <Typography className="ui-stat-label">{label}</Typography>
                {icon && <Box className="ui-stat-icon">{icon}</Box>}
            </Box>
            <Typography className="ui-stat-value">
                {loading ? <Skeleton width="60%" /> : (typeof value === "number" ? value.toLocaleString() : value)}
            </Typography>
            {(delta != null || caption) && (
                <Box className="ui-stat-foot">
                    {delta != null && (
                        <span className={`ui-delta ${up ? 'up' : 'down'}`}>
                            {up ? <LuArrowUp style={{ fontSize: 13 }} /> : <LuArrowDown style={{ fontSize: 13 }} />}
                            {`${up ? '+' : ''}${Number(delta).toFixed(1)}%`}
                        </span>
                    )}
                    {caption && <span className="ui-stat-caption">{caption}</span>}
                </Box>
            )}
        </Box>
    );
}
