import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Avatar, Box, Collapse, Menu, MenuItem, ListItemIcon, Tooltip, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BRAND } from '../Config/brand';
import { ChevronDown as LuChevronDown, ChevronsLeft as LuChevronsLeft, ChevronsRight as LuChevronsRight } from 'lucide-react';

export const isActivePath = (pathname, segment) =>
    pathname === `/${segment}` || pathname.startsWith(`/${segment}/`);

export const initials = (user) => {
    const src = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.fullName || user?.email || '';
    const parts = src.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts.length === 1 ? parts[0][0] : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

/*
  Sidebar — grouped, collapsible navigation.
    collapsed  → icon rail (labels in tooltips, sections open as flyout menus)
    mobile     → rendered inside a temporary Drawer by the layout
*/
export default function Sidebar({ groups, collapsed, onToggleCollapse, mobile, user }) {
    const { t, i18n } = useTranslation();
    const { pathname } = useLocation();
    const isRTL = i18n.language === 'ar';
    const rail = collapsed && !mobile;
    const isStaff = (user?.roles || []).some(r => r === 'SuperUser' || r === 'Admin');

    // Sections auto-open when they contain the active page.
    const [open, setOpen] = useState({});
    useEffect(() => {
        const next = {};
        groups.forEach(g => g.items.forEach(i => {
            if (i.children?.some(c => isActivePath(pathname, c.segment))) next[i.segment] = true;
        }));
        setOpen(prev => ({ ...prev, ...next }));
    }, [pathname, groups]);

    // Only the closest menu entry is highlighted: on /a/b that is the "a/b" entry, not "a" too.
    const activeSegment = useMemo(() => {
        let best = null;
        groups.forEach(g => g.items.forEach(i => [i, ...(i.children || [])].forEach(x => {
            if (x.segment && isActivePath(pathname, x.segment) && (!best || x.segment.length > best.length)) best = x.segment;
        })));
        return best;
    }, [pathname, groups]);

    const [flyout, setFlyout] = useState({ anchor: null, item: null });

    const tipPlacement = isRTL ? 'left' : 'right';

    const renderLink = (item, nested = false) => {
        const active = item.segment === activeSegment;
        const link = (
            <Link
                key={item.segment}
                to={`/${item.segment}`}
                className={`sb-item${active ? ' active' : ''}${nested ? ' nested' : ''}`}
                aria-current={active ? 'page' : undefined}
            >
                <span className="sb-icon">{item.icon}</span>
                {!rail && <span className="sb-label">{t(item.title)}</span>}
            </Link>
        );
        return rail ? <Tooltip key={item.segment} title={t(item.title)} placement={tipPlacement}>{link}</Tooltip> : link;
    };

    const renderSection = (item) => {
        const childActive = item.children.some(c => isActivePath(pathname, c.segment));
        const isOpen = !!open[item.segment];

        if (rail) {
            return (
                <Tooltip key={item.segment} title={t(item.title)} placement={tipPlacement}>
                    <button
                        type="button"
                        className={`sb-item${childActive ? ' active' : ''}`}
                        onClick={(e) => setFlyout({ anchor: e.currentTarget, item })}
                    >
                        <span className="sb-icon">{item.icon}</span>
                    </button>
                </Tooltip>
            );
        }

        return (
            <div key={item.segment} className="sb-section">
                <button
                    type="button"
                    className={`sb-item sb-parent${childActive ? ' child-active' : ''}`}
                    onClick={() => setOpen(prev => ({ ...prev, [item.segment]: !prev[item.segment] }))}
                    aria-expanded={isOpen}
                >
                    <span className="sb-icon">{item.icon}</span>
                    <span className="sb-label">{t(item.title)}</span>
                    <LuChevronDown className={`sb-caret${isOpen ? ' open' : ''}`} />
                </button>
                <Collapse in={isOpen} timeout={200} unmountOnExit>
                    <div className="sb-children">{item.children.map(c => renderLink(c, true))}</div>
                </Collapse>
            </div>
        );
    };

    return (
        <aside className={`sb${rail ? ' rail' : ''}${mobile ? ' mobile' : ''}`}>
            <div className="sb-brand">
                <Link to="/dashboard" className="sb-logo-link" aria-label="Home">
                    <img src={rail ? BRAND.logoMark : BRAND.logo} alt="Logo" className={`sb-logo${rail ? ' small' : ''}`} />
                </Link>
                {!rail && isStaff && <span className="sb-brand-tag">{t('BACK_OFFICE', 'Back office')}</span>}
            </div>

            <nav className="sb-nav">
                {groups.map((g, gi) => (
                    <div key={g.group} className="sb-group" style={{ animationDelay: `${gi * 40}ms` }}>
                        {rail ? (gi > 0 && <div className="sb-sep" />) : <div className="sb-group-title">{t(g.group)}</div>}
                        {g.items.map(i => (i.children ? renderSection(i) : renderLink(i)))}
                    </div>
                ))}
            </nav>

            <div className="sb-foot">
                {!mobile && (
                    <button type="button" className="sb-item sb-collapse" onClick={onToggleCollapse} aria-label={t('TOGGLE_MENU', 'Toggle menu')}>
                        <span className="sb-icon">
                            {(rail !== isRTL) ? <LuChevronsRight /> : <LuChevronsLeft />}
                        </span>
                        {!rail && <span className="sb-label">{t('COLLAPSE_MENU', 'Collapse')}</span>}
                    </button>
                )}
                <Link to="/profile" className={`sb-user${rail ? ' rail' : ''}`}>
                    <Avatar className="sb-avatar">{initials(user)}</Avatar>
                    {!rail && (
                        <Box sx={{ minWidth: 0 }}>
                            <Typography className="sb-user-name" noWrap>{user?.fullName || user?.email}</Typography>
                            <Typography className="sb-user-role" noWrap>{(user?.roles || []).join(', ') || t('CUSTOMER', 'Customer')}</Typography>
                        </Box>
                    )}
                </Link>
            </div>

            {/* flyout for sections while the rail is collapsed */}
            <Menu
                anchorEl={flyout.anchor}
                open={!!flyout.anchor}
                onClose={() => setFlyout({ anchor: null, item: null })}
                anchorOrigin={{ vertical: 'top', horizontal: isRTL ? 'left' : 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: isRTL ? 'right' : 'left' }}
                slotProps={{ paper: { sx: { minWidth: 220, ml: isRTL ? -1 : 1 } } }}
            >
                {flyout.item && <Typography variant="overline" sx={{ px: 1.5, color: 'text.secondary' }}>{t(flyout.item.title)}</Typography>}
                {flyout.item?.children.map(c => (
                    <MenuItem
                        key={c.segment}
                        component={Link}
                        to={`/${c.segment}`}
                        selected={isActivePath(pathname, c.segment)}
                        onClick={() => setFlyout({ anchor: null, item: null })}
                    >
                        <ListItemIcon>{c.icon}</ListItemIcon>
                        {t(c.title)}
                    </MenuItem>
                ))}
            </Menu>
        </aside>
    );
}

