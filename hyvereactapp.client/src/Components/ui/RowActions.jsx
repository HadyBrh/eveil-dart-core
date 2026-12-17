import { Box, IconButton, Switch, Tooltip } from '@mui/material';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye as LuEye, Pencil as LuPencil, RotateCcw as LuRotateCcw, Trash2 as LuTrash2 } from 'lucide-react';

/*
  RowActions — the standard inline action group for table rows.
  Icons sit faded until the row is hovered (see .dt-row:hover in ui.css).

    viewTo       → link for the eye button
    onView, onEdit, onDelete, onRestore
    toggle       → { checked, onChange } renders the enable/disable switch
    isDeleted    → swaps Delete for Restore (restore only if canRestore)
    canRestore
    extra        → [{ icon, label, onClick, to, color }]
*/
export default function RowActions({ viewTo, onView, onEdit, onDelete, onRestore, toggle, isDeleted, canRestore, extra = [] }) {
    const { t } = useTranslation();

    const btn = (key, label, icon, props, danger) => (
        <Tooltip key={key} title={label}>
            <IconButton size="small" className={`row-act${danger ? ' danger' : ''}`} aria-label={label} {...props}>
                {icon}
            </IconButton>
        </Tooltip>
    );

    return (
        <Box className="row-actions">
            {toggle && (
                <Tooltip title={toggle.checked ? t('DISABLE', 'Disable') : t('ENABLE', 'Enable')}>
                    <Switch size="small" checked={!!toggle.checked} onChange={toggle.onChange} className="row-switch" />
                </Tooltip>
            )}
            {extra.map((x, i) => btn(`x${i}`, x.label, x.icon, x.to ? { component: Link, to: x.to } : { onClick: x.onClick, color: x.color }))}
            {viewTo && btn('view', t('VIEW', 'View'), <LuEye />, { component: Link, to: viewTo })}
            {!viewTo && onView && btn('view', t('VIEW', 'View'), <LuEye />, { onClick: onView })}
            {onEdit && btn('edit', t('EDIT'), <LuPencil />, { onClick: onEdit })}
            {!isDeleted && onDelete && btn('del', t('DELETE', 'Delete'), <LuTrash2 />, { onClick: onDelete }, true)}
            {isDeleted && canRestore && onRestore && btn('restore', t('RESTORE', 'Restore'), <LuRotateCcw />, { onClick: onRestore })}
        </Box>
    );
}
