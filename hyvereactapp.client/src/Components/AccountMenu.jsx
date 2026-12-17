import React, { useState } from 'react';
import {
    Avatar,
    Box,
    Divider,
    IconButton,
    ListItemIcon,
    Menu,
    MenuItem,
    Tooltip,
    Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { announceSignedOut } from '../Services/authSession';
import { useUser } from '../Context/UserContext';
import { isAdmin } from '../Utilities/roles';
import { LogOut as LuLogOut, MapPin as LuMapPin, Settings as LuSettings, User as LuUser } from 'lucide-react';

// Builds up to two initials from the user's name (falls back to the email).
function getInitials(user) {
    const source =
        [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
        user?.fullName ||
        user?.email ||
        '';
    const parts = source.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

// Top-bar avatar button that opens a dropdown with Profile / Settings / Logout.
export default function AccountMenu({ onLogout }) {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { user } = useUser();

    const [anchorEl, setAnchorEl] = useState(null);
    const open = Boolean(anchorEl);

    const openMenu = (e) => setAnchorEl(e.currentTarget);
    const closeMenu = () => setAnchorEl(null);

    const go = (path) => {
        closeMenu();
        navigate(path);
    };

    const handleLogout = () => {
        closeMenu();
        axios.post('/api/account/logout')
            .then(() => {
                announceSignedOut(); // every other tab signs out too
                localStorage.removeItem('user');
                if (onLogout) onLogout();
                navigate('/login');
            })
            .catch(() => navigate('/login'));
    };

    const displayName = user?.fullName || user?.email || '';
    const roleLabel = Array.isArray(user?.roles) ? user.roles.join(', ') : '';

    return (
        <>
            <Tooltip title={t('ACCOUNT')}>
                <IconButton onClick={openMenu} size="small" aria-label={t('ACCOUNT')} sx={{ p: 0.5 }}>
                    <Avatar sx={{ width: 30, height: 30, fontSize: 12, fontWeight: 600, bgcolor: 'var(--app-surface-3)', color: 'var(--app-text-2)', border: '1px solid var(--app-border)' }}>
                        {getInitials(user)}
                    </Avatar>
                </IconButton>
            </Tooltip>

            <Menu
                anchorEl={anchorEl}
                open={open}
                onClose={closeMenu}
                onClick={closeMenu}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ paper: { elevation: 3, sx: { mt: 1, minWidth: 220, overflow: 'visible' } } }}
            >
                <Box sx={{ px: 2, py: 1 }}>
                    <Typography variant="subtitle2" noWrap sx={{
                        fontWeight: 600
                    }}>
                        {displayName}
                    </Typography>
                    {roleLabel && (
                        <Typography variant="caption" noWrap component="div" sx={{
                            color: "text.secondary"
                        }}>
                            {roleLabel}
                        </Typography>
                    )}
                </Box>

                <Divider />

                <MenuItem onClick={() => go('/profile')}>
                    <ListItemIcon>
                        <LuUser />
                    </ListItemIcon>
                    {t('PROFILE')}
                </MenuItem>

                {!isAdmin(user) && (
                    <MenuItem onClick={() => go('/my-addresses')}>
                        <ListItemIcon>
                            <LuMapPin />
                        </ListItemIcon>
                        {t('MY_ADDRESSES')}
                    </MenuItem>
                )}

                <MenuItem onClick={() => go('/preferences')}>
                    <ListItemIcon>
                        <LuSettings />
                    </ListItemIcon>
                    {t('SETTINGS')}
                </MenuItem>

                <Divider />

                <MenuItem onClick={handleLogout}>
                    <ListItemIcon>
                        <LuLogOut />
                    </ListItemIcon>
                    {t('LOGOUT')}
                </MenuItem>
            </Menu>
        </>
    );
}
