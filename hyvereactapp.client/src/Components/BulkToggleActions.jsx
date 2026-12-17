import { useState } from 'react';
import { Button, Divider, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ChevronDown as LuChevronDown, ToggleLeft as LuToggleLeft, ToggleRight as LuToggleRight } from 'lucide-react';
import { PostAction } from '../Services/ApiService';
import { useSnackbar } from './SnackbarProvider';
import { useConfirm } from './ConfirmDialog';

/*
  "Actions ▾" page-header menu for list pages (HyvePage `headerActions`): page-wide actions such as
  "Update time zones", then "Enable all" / "Disable all". One button keeps the header on one line
  (also on phones). The "Working…" overlay shows by itself while a request runs (PostAction),
  then the list reloads.
    enable / disable: { label, endpoint, confirm, success }
    extra: [{ key, icon, label, endpoint, success, confirm? }]
*/
export default function BulkToggleActions({ reload, enable, disable, extra = [] }) {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const confirm = useConfirm();
    const [anchor, setAnchor] = useState(null);

    const run = async (a, variant, confirmText) => {
        setAnchor(null);
        if (a.confirm) {
            const ok = await confirm({ title: t('CONFIRM_ACTION_TITLE', 'Are you sure?'), message: a.confirm, variant, confirmText: confirmText || a.label });
            if (!ok) return;
        }
        const res = await PostAction(a.endpoint, {});
        if (!res.success) {
            showMessage(typeof res.error === 'string' ? res.error : t('OPERATION_FAILED', 'Operation failed'), 'error');
            return;
        }
        showMessage(a.success, 'success');
        reload?.();
    };

    return (
        <>
            <Button
                variant="outlined"
                color="inherit"
                endIcon={<LuChevronDown className={`hdr-menu-chevron${anchor ? ' open' : ''}`} />}
                onClick={(e) => setAnchor(e.currentTarget)}
                aria-haspopup="menu"
                aria-expanded={!!anchor}
            >
                {t('ACTIONS', 'Actions')}
            </Button>
            <Menu
                anchorEl={anchor}
                open={!!anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ paper: { elevation: 3, sx: { mt: 0.5, minWidth: 230 } } }}
            >
                {extra.map((a) => (
                    <MenuItem key={a.key} onClick={() => run(a, 'info')}>
                        <ListItemIcon>{a.icon}</ListItemIcon>
                        <ListItemText>{a.label}</ListItemText>
                    </MenuItem>
                ))}
                {extra.length > 0 && (enable || disable) && <Divider />}
                {enable && (
                    <MenuItem onClick={() => run(enable, 'success', t('ENABLE', 'Enable'))}>
                        <ListItemIcon><LuToggleRight /></ListItemIcon>
                        <ListItemText>{enable.label}</ListItemText>
                    </MenuItem>
                )}
                {disable && (
                    <MenuItem className="menu-danger" onClick={() => run(disable, 'warning', t('DISABLE', 'Disable'))}>
                        <ListItemIcon><LuToggleLeft /></ListItemIcon>
                        <ListItemText>{disable.label}</ListItemText>
                    </MenuItem>
                )}
            </Menu>
        </>
    );
}
