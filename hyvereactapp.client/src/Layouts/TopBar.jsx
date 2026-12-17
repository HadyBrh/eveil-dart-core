import React from 'react';
import { Link } from 'react-router-dom';
import { IconButton } from '@mui/material';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../Components/LanguageSwitcher';
import AccountMenu from '../Components/AccountMenu';
import { ChevronRight as LuChevronRight, Menu as LuMenu, Search as LuSearch } from 'lucide-react';

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || '');

/*
  TopBar — sticky, translucent bar above every page:
  burger (mobile) · breadcrumb trail · page search (Ctrl+K) · language · account
*/
export default function TopBar({ crumbs, onOpenMenu, onOpenSearch, onLogout, isMobile }) {
    const { t, i18n } = useTranslation();
    const isRTL = i18n.language === 'ar';

    return (
        <header className="tb">
            {isMobile && (
                <IconButton onClick={onOpenMenu} aria-label={t('TOGGLE_MENU', 'Toggle menu')} className="tb-btn">
                    <LuMenu />
                </IconButton>
            )}

            <nav className="tb-crumbs" aria-label="breadcrumb">
                {crumbs.map((c, i) => (
                    <React.Fragment key={i}>
                        {i > 0 && <LuChevronRight className="tb-crumb-sep" style={{ transform: isRTL ? 'scaleX(-1)' : undefined }} />}
                        {c.to && i < crumbs.length - 1
                            ? <Link to={c.to} className="tb-crumb">{c.label}</Link>
                            : <span className={`tb-crumb${i === crumbs.length - 1 ? ' current' : ''}`}>{c.label}</span>}
                    </React.Fragment>
                ))}
            </nav>

            <div className="tb-spacer" />

            <button type="button" className="tb-search" onClick={onOpenSearch}>
                <LuSearch />
                <span className="tb-search-text">{t('SEARCH_PAGES', 'Search pages…')}</span>
                <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
            </button>

            <LanguageSwitcher />
            <AccountMenu onLogout={onLogout} />
        </header>
    );
}
