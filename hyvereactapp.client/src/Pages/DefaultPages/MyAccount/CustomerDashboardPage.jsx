import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Grid, List, ListItem, ListItemIcon, ListItemText, Skeleton } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useUser } from '../../../Context/UserContext';
import { GetAction } from '../../../Services/ApiService';
import PageHeader from '../../../Components/ui/PageHeader';
import StatCard from '../../../Components/ui/StatCard';
import SectionCard from '../../../Components/ui/SectionCard';
import EmptyState from '../../../Components/ui/EmptyState';
import { CircleCheck as LuCircleCheck, CircleX as LuCircleX, History as LuHistory, House as LuHouse, MapPin as LuMapPin, MonitorSmartphone as LuMonitorSmartphone, User as LuUser } from 'lucide-react';

/*
  Home page for signed-in non-staff users: a short account overview with
  shortcuts to their profile and addresses, and their most recent sign-ins.
  Data: GET /api/MyAccount/Overview → { stats: { addressCount, activeSessions }, recentLogins: [...] }
*/
export default function CustomerDashboardPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user } = useUser();

    const [overview, setOverview] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        (async () => {
            setLoading(true);
            const data = await GetAction('/api/MyAccount/Overview');
            if (active) { setOverview(data || null); setLoading(false); }
        })();
        return () => { active = false; };
    }, []);

    const stats = overview?.stats || {};
    const logins = overview?.recentLogins || [];
    const firstName = user?.firstName || (user?.fullName || '').split(' ')[0] || '';

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2.5 }, maxWidth: 1180, mx: 'auto' }}>
            <PageHeader
                icon={<LuHouse />}
                title={firstName ? t('WELCOME_NAME', 'Welcome, {{name}}', { name: firstName }) : t('WELCOME', 'Welcome')}
                subtitle={t('CUSTOMER_HOME_SUBTITLE', 'Your account at a glance.')}
            />

            <Grid container spacing={2} sx={{ mb: 2.5 }}>
                <Grid size={{ xs: 12, sm: 4 }}>
                    <StatCard
                        label={t('MY_ADDRESSES', 'My addresses')}
                        value={stats.addressCount ?? 0}
                        icon={<LuMapPin />}
                        color="info"
                        loading={loading}
                        onClick={() => navigate('/my-addresses')}
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                    <StatCard
                        label={t('ACTIVE_SESSIONS', 'Signed-in devices')}
                        value={stats.activeSessions ?? 0}
                        icon={<LuMonitorSmartphone />}
                        color="primary"
                        loading={loading}
                        onClick={() => navigate('/profile#sessions')}
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                    <StatCard
                        label={t('PROFILE', 'Profile')}
                        value={user?.fullName || '—'}
                        icon={<LuUser />}
                        color="success"
                        onClick={() => navigate('/profile')}
                    />
                </Grid>
            </Grid>

            <SectionCard
                icon={<LuHistory />}
                title={t('RECENT_SIGN_INS', 'Recent sign-ins')}
                action={<Button size="small" onClick={() => navigate('/profile#sessions')}>{t('MANAGE_DEVICES', 'Manage devices')}</Button>}
            >
                {loading ? (
                    [0, 1, 2].map(i => <Skeleton key={i} height={44} />)
                ) : logins.length === 0 ? (
                    <EmptyState compact icon={<LuHistory />} title={t('NO_SIGN_INS', 'No sign-ins yet')} />
                ) : (
                    <List disablePadding>
                        {logins.map(l => {
                            const ok = l.result === 'Success';
                            return (
                                <ListItem key={l.id} divider disableGutters>
                                    <ListItemIcon sx={{ minWidth: 36, color: ok ? 'success.main' : 'error.main' }}>
                                        {ok ? <LuCircleCheck /> : <LuCircleX />}
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={[l.browser, l.os].filter(Boolean).join(' · ') || t('UNKNOWN_DEVICE', 'Unknown device')}
                                        secondary={[l.dateCreated, l.ipAddress].filter(Boolean).join(' · ')}
                                    />
                                </ListItem>
                            );
                        })}
                    </List>
                )}
            </SectionCard>
        </Box>
    );
}
