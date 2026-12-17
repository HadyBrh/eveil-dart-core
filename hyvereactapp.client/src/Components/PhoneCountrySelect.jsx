import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Popover from '@mui/material/Popover';
import { getCountryCallingCode } from 'react-phone-number-input';
import { Check as LuCheck, ChevronDown as LuChevronDown, Search as LuSearch } from 'lucide-react';

/*
  The country picker of <PhoneField> (react-phone-number-input's `countrySelectComponent`).
  Replaces the browser's plain <select>: a flag button that opens a searchable list
  (flag · country name · +code, the current one ticked). Keyboard: ↑ ↓ Enter, Esc closes.
  The library passes: value (e.g. "LB"), onChange(country), options [{ value, label }],
  iconComponent (the flag), disabled / readOnly.
*/
const codeOf = (c) => { try { return `+${getCountryCallingCode(c)}`; } catch { return ''; } };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function PhoneCountrySelect({ value, onChange, options = [], iconComponent: Flag, disabled, readOnly }) {
    const { t, i18n } = useTranslation();
    const rtl = (i18n.language || '').startsWith('ar');
    const btn = useRef(null);
    const list = useRef(null);
    const [anchor, setAnchor] = useState(null);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);

    const items = useMemo(() => options
        .filter((o) => o.value && !o.divider)
        .map((o) => ({ ...o, code: codeOf(o.value) })), [options]);
    const locked = disabled || readOnly || items.length <= 1;
    const current = items.find((o) => o.value === value);

    const shown = useMemo(() => {
        const q = norm(query.trim()).replace(/^\+/, '');
        if (!q) return items;
        return items.filter((o) => norm(o.label).includes(q) || o.code.slice(1).startsWith(q) || o.value.toLowerCase() === q);
    }, [items, query]);

    const open = (e) => {
        if (locked) return;
        setQuery('');
        setActive(Math.max(0, items.findIndex((o) => o.value === value)));
        setAnchor(e.currentTarget.closest('.mui-phone-input') || e.currentTarget);
    };
    const close = () => { setAnchor(null); setTimeout(() => btn.current?.focus(), 0); };
    // after choosing, the cursor goes straight to the number (not back to the flag)
    const pick = (c) => {
        const input = btn.current?.closest('.mui-phone-input')?.querySelector('input.PhoneInputInput');
        setAnchor(null);
        if (c && c !== value) onChange(c);
        setTimeout(() => (input || btn.current)?.focus(), 0);
    };

    // keep the highlighted row visible while moving with the arrow keys
    useEffect(() => {
        list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
    }, [active, anchor]);

    const onKey = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(shown.length - 1, i + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
        else if (e.key === 'Enter') { e.preventDefault(); pick(shown[active]?.value); }
    };

    return (
        <>
            <button
                ref={btn}
                type="button"
                className={`pcs-trigger${anchor ? ' open' : ''}`}
                onClick={open}
                onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(e); } }}
                disabled={disabled}
                aria-disabled={locked || undefined}
                tabIndex={locked ? -1 : 0}
                aria-haspopup="listbox"
                aria-expanded={!!anchor}
                aria-label={current ? `${current.label} ${current.code}` : t('PHONE_COUNTRY', 'Country')}
                title={current?.label}
            >
                <span className="pcs-flag">{value && Flag ? <Flag country={value} label={current?.label || value} /> : null}</span>
                {!locked && <LuChevronDown className="pcs-chevron" aria-hidden />}
            </button>

            <Popover
                open={!!anchor}
                anchorEl={anchor}
                onClose={close}
                disableRestoreFocus
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                slotProps={{ paper: { className: 'pcs-paper', style: { width: Math.max(280, anchor?.offsetWidth || 0), maxWidth: 'calc(100vw - 24px)' } } }}
            >
                <div dir={rtl ? 'rtl' : 'ltr'} onKeyDown={onKey}>
                    {items.length > 6 && (
                        <div className="pcs-search">
                            <LuSearch aria-hidden />
                            <input
                                autoFocus
                                value={query}
                                onChange={(e) => { setQuery(e.target.value); setActive(0); }}
                                placeholder={t('SEARCH_COUNTRY', 'Search country or code')}
                                aria-label={t('SEARCH_COUNTRY', 'Search country or code')}
                            />
                        </div>
                    )}
                    <ul
                        ref={list}
                        className="pcs-list"
                        role="listbox"
                        tabIndex={items.length > 6 ? -1 : 0}
                        autoFocus={items.length <= 6}
                        aria-activedescendant={shown[active] ? `pcs-${shown[active].value}` : undefined}
                    >
                        {shown.map((o, i) => (
                            <li
                                key={o.value}
                                id={`pcs-${o.value}`}
                                data-i={i}
                                role="option"
                                aria-selected={o.value === value}
                                className={`pcs-item${i === active ? ' active' : ''}${o.value === value ? ' selected' : ''}`}
                                onMouseEnter={() => setActive(i)}
                                onClick={() => pick(o.value)}
                            >
                                <span className="pcs-flag">{Flag && <Flag country={o.value} label={o.label} />}</span>
                                <span className="pcs-name">{o.label}</span>
                                <span className="pcs-code ltr">{o.code}</span>
                                <span className="pcs-tick">{o.value === value && <LuCheck aria-hidden />}</span>
                            </li>
                        ))}
                        {!shown.length && <li className="pcs-empty">{t('NO_COUNTRY_FOUND', 'No country found')}</li>}
                    </ul>
                </div>
            </Popover>
        </>
    );
}
