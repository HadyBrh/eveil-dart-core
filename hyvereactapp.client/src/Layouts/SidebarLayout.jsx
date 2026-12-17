import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Drawer, useMediaQuery } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { navForRoles, flattenNav } from '../Naviagtion/CustomNavigation';
import { useUser } from '../Context/UserContext';
import Sidebar, { isActivePath } from './Sidebar';
import TopBar from './TopBar';
import CommandPalette from './CommandPalette';
import ErrorBoundary from '../Components/ui/ErrorBoundary';
import SessionWatcher from '../Components/SessionWatcher';
import StepUpDialog from '../Components/StepUpDialog';
import { announceSignedOut } from '../Services/authSession';
import { LogOut as LuLogOut } from 'lucide-react';

const COLLAPSE_KEY = 'sidebar-collapsed';
const readCollapsed = () => { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } };

// Pretty labels for detail routes that aren't nav entries (e.g. /items/new).
const DETAIL_LABELS = { new: ['NEW', 'New'] };

const SidebarLayout = ({ onLogout }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { t, i18n } = useTranslation();
    const { user, loadingUser } = useUser();

    const isMobile = useMediaQuery('(max-width: 991px)');
    const [collapsed, setCollapsed] = useState(readCollapsed);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [paletteOpen, setPaletteOpen] = useState(false);

    useEffect(() => { try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ } }, [collapsed]);
    useEffect(() => { setMobileOpen(false); }, [location.pathname]);

    // Ctrl/⌘+K opens the page search from anywhere.
    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setPaletteOpen(o => !o);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const groups = useMemo(() => navForRoles(user?.roles || []), [user]);
    const pages = useMemo(() => flattenNav(groups), [groups]);

    // Breadcrumbs derived from the nav: Group › Section › Page › (Details)
    const crumbs = useMemo(() => {
        const match = [...pages]
            .sort((a, b) => b.segment.length - a.segment.length)
            .find(p => isActivePath(location.pathname, p.segment));
        if (!match) return [{ label: t('DASHBOARD'), to: '/dashboard' }];
        const out = [{ label: t(match.group) }];
        if (match.parent) out.push({ label: t(match.parent) });
        out.push({ label: t(match.title), to: `/${match.segment}` });
        const rest = location.pathname.slice(match.segment.length + 2);
        if (rest) {
            const [k, d] = DETAIL_LABELS[rest] || ['DETAILS', 'Details'];
            out.push({ label: t(k, d) });
        }
        return out;
    }, [location.pathname, pages, t]);

    const handleLogout = () => {
        axios.post('/api/account/logout')
            .finally(() => {
                announceSignedOut(); // every other tab signs out too
                localStorage.removeItem('user');
                if (onLogout) onLogout();
                navigate('/login');
            });
    };

    const actions = useMemo(() => {
        const list = [];
        list.push({ id: 'logout', title: t('LOGOUT'), icon: <LuLogOut />, run: handleLogout, keywords: 'sign out exit' });
        return list;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, t]);

    if (loadingUser) return null;

    const sidebar = (mobile) => (
        <Sidebar
            groups={groups}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed(c => !c)}
            mobile={mobile}
            user={user}
        />
    );

    return (
        <div className={`shell${collapsed && !isMobile ? ' collapsed' : ''}`}>
            {isMobile ? (
                <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} slotProps={{ paper: { className: 'sb-drawer-paper' } }}>
                    {sidebar(true)}
                </Drawer>
            ) : sidebar(false)}

            <main className="shell-main">
                <TopBar
                    crumbs={crumbs}
                    isMobile={isMobile}
                    onOpenMenu={() => setMobileOpen(true)}
                    onOpenSearch={() => setPaletteOpen(true)}
                    onLogout={onLogout}
                />
                <div className="content-scroll shell-content">
                    {/* New page or new language → the page reloads its data (the server answers in the
                        chosen language); the sidebar and top bar stay as they are. */}
                    <div className="shell-page" key={`${location.pathname}|${i18n.language}`}>
                        <ErrorBoundary resetKey={location.pathname}><Outlet /></ErrorBoundary>
                    </div>
                </div>
            </main>

            <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={pages} actions={actions} />
            <SessionWatcher />
            <StepUpDialog />
        </div>
    );
};

export default SidebarLayout;
