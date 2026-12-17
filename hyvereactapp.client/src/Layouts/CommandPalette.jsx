import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, InputBase } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight as LuArrowUpRight, CornerDownLeft as LuCornerDownLeft, Search as LuSearch } from 'lucide-react';

/*
  CommandPalette — Ctrl/⌘+K quick navigation and actions.
    pages   → flat nav entries [{ segment, title, icon, group, parent, keywords }]
    actions → [{ id, title, icon, run, keywords }]
*/
export default function CommandPalette({ open, onClose, pages, actions = [] }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [q, setQ] = useState('');
    const [idx, setIdx] = useState(0);
    const listRef = useRef(null);

    useEffect(() => { if (open) { setQ(''); setIdx(0); } }, [open]);

    const entries = useMemo(() => {
        const pageEntries = pages.map(p => ({
            id: `p:${p.segment}`,
            kind: 'page',
            title: t(p.title),
            trail: [t(p.group), p.parent ? t(p.parent) : null].filter(Boolean).join(' › '),
            icon: p.icon,
            haystack: `${t(p.title)} ${p.title} ${t(p.group)} ${p.parent ? t(p.parent) : ''} ${p.keywords || ''} ${p.segment}`.toLowerCase(),
            run: () => navigate(`/${p.segment}`),
        }));
        const actionEntries = actions.map(a => ({
            id: `a:${a.id}`,
            kind: 'action',
            title: a.title,
            trail: t('CMD_ACTION', 'Action'),
            icon: a.icon,
            haystack: `${a.title} ${a.keywords || ''}`.toLowerCase(),
            run: a.run,
        }));
        const all = [...actionEntries, ...pageEntries];
        const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
        if (!terms.length) return all;
        return all.filter(e => terms.every(term => e.haystack.includes(term)));
    }, [pages, actions, q, t, navigate]);

    useEffect(() => { setIdx(0); }, [q]);

    useEffect(() => {
        const el = listRef.current?.querySelector(`[data-idx="${idx}"]`);
        el?.scrollIntoView({ block: 'nearest' });
    }, [idx]);

    const run = (e) => {
        if (!e) return;
        onClose();
        setTimeout(() => e.run(), 0);
    };

    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(entries.length - 1, i + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(0, i - 1)); }
        else if (e.key === 'Enter') { e.preventDefault(); run(entries[idx]); }
    };

    return (
        <Dialog open={open} onClose={onClose} className="cmdk" maxWidth={false} slotProps={{ paper: { className: 'cmdk-paper' } }}>
            <div className="cmdk-input">
                <LuSearch />
                <InputBase
                    autoFocus
                    fullWidth
                    placeholder={t('CMD_PLACEHOLDER', 'Search pages and actions…')}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={onKeyDown}
                />
                <kbd>Esc</kbd>
            </div>
            <div className="cmdk-list" ref={listRef}>
                {entries.length === 0 && <div className="cmdk-empty">{t('CMD_NO_RESULTS', 'No matching pages')}</div>}
                {entries.map((e, i) => (
                    <button
                        key={e.id}
                        type="button"
                        data-idx={i}
                        className={`cmdk-item${i === idx ? ' active' : ''}`}
                        onMouseMove={() => setIdx(i)}
                        onClick={() => run(e)}
                    >
                        <span className="cmdk-icon">{e.icon}</span>
                        <span className="cmdk-text">
                            <span className="cmdk-title">{e.title}</span>
                            {e.trail && <span className="cmdk-trail">{e.trail}</span>}
                        </span>
                        {i === idx ? <LuCornerDownLeft className="cmdk-enter" /> : e.kind === 'page' ? <LuArrowUpRight className="cmdk-go" /> : null}
                    </button>
                ))}
            </div>
            <div className="cmdk-foot">
                <span><kbd>↑</kbd><kbd>↓</kbd> {t('CMD_NAVIGATE', 'navigate')}</span>
                <span><kbd>Enter</kbd> {t('CMD_OPEN', 'open')}</span>
                <span><kbd>Esc</kbd> {t('CMD_CLOSE', 'close')}</span>
            </div>
        </Dialog>
    );
}
