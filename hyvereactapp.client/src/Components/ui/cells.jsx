/* eslint-disable react-refresh/only-export-components */
import i18n from '../../i18n/i18n';
import { GetPaged } from '../../Services/ApiService';

// Reusable table-cell renderers so every list formats people, money and dates the same way.

const AVATAR_COLORS = ['#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#475569', '#ea580c'];
const hash = (s) => [...String(s || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const initialsOf = (name) => {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts.length === 1 ? parts[0][0] : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export function PersonCell({ name, sub, seed }) {
    return (
        <div className="ui-person">
            <span className="ui-person-avatar" style={{ background: AVATAR_COLORS[hash(seed ?? name) % AVATAR_COLORS.length] }}>
                {initialsOf(name)}
            </span>
            <div style={{ minWidth: 0 }}>
                <div className="ui-person-name">{name || '—'}</div>
                {sub && <div className="ui-person-sub">{sub}</div>}
            </div>
        </div>
    );
}

const mf = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatMoney = (amount, currency) => `${currency ? `${currency} ` : ''}${mf.format(Number(amount) || 0)}`;

export function MoneyCell({ amount, currency, signed = false }) {
    const n = Number(amount) || 0;
    const cls = signed ? (n > 0 ? ' pos' : n < 0 ? ' neg' : '') : '';
    return <span className={`ui-money${cls}`}>{formatMoney(n, currency)}</span>;
}

/* ---------------------------------------------------------------- site time zone
   Every date is shown in the SITE time zone (Settings → time zone), never the browser's.
   The API sends dates already converted to site time as text ("2026-11-13 09:45 AM",
   "2026-11-13") — those are shown as they are. Dates with a zone ("…Z", "+02:00") are converted
   to site time. "x minutes ago" compares with the current site time.
   Internally a parsed date is a "wall clock" Date: its local fields = the site's clock. */
let siteTimeZone = null; // IANA id, e.g. "Asia/Beirut"; null = browser zone until loaded
export const setSiteTimeZone = (tz) => {
    try { if (tz) { new Intl.DateTimeFormat('en-US', { timeZone: tz }); siteTimeZone = tz; } } catch { /* unknown zone */ }
};
export const getSiteTimeZone = () => siteTimeZone;

// An instant → the site's wall clock (as a Date whose local fields are the site time).
const toSiteWall = (instant) => {
    if (!siteTimeZone) return new Date(instant.getTime());
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone: siteTimeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(instant).map((x) => [x.type, x.value]));
    return new Date(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
};
// The current site time (wall clock).
export const siteNow = () => toSiteWall(new Date());
// Today in the site time zone as "yyyy-MM-dd" (for date inputs and "today" defaults).
export const siteTodayIso = () => {
    const d = siteNow();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Parses anything the API sends into a site wall-clock Date (or null).
export const parseSiteDate = (v) => {
    if (v == null || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : toSiteWall(v);
    const s = String(v).trim();
    // already site time, no zone: "2026-11-13 09:45 AM", "2026-11-13 09:45", "2026-11-13T09:45:00", "2026-11-13"
    let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*([AaPp][Mm])?)?$/.exec(s);
    if (m) {
        let h = +(m[4] || 0);
        if (m[7]) { const pm = /p/i.test(m[7]); if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
        return new Date(+m[1], +m[2] - 1, +m[3], h, +(m[5] || 0), +(m[6] || 0));
    }
    // "dd/MM/yyyy HH:mm" — site time
    m = /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2}))?/.exec(s);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
    // with a zone (ISO "…Z" / "+02:00") or anything else Date understands → convert to site time
    const d = new Date(s);
    return isNaN(d) ? null : toSiteWall(d);
};

export const timeAgo = (date) => {
    const d = parseSiteDate(date);
    if (!d) return '';
    const s = Math.round((siteNow().getTime() - d.getTime()) / 1000);
    const rtf = new Intl.RelativeTimeFormat(i18n.language || undefined, { numeric: 'auto' });
    const abs = Math.abs(s);
    if (abs < 60) return rtf.format(-s, 'second');
    if (abs < 3600) return rtf.format(-Math.round(s / 60), 'minute');
    if (abs < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
    if (abs < 86400 * 30) return rtf.format(-Math.round(s / 86400), 'day');
    if (abs < 86400 * 365) return rtf.format(-Math.round(s / (86400 * 30)), 'month');
    return rtf.format(-Math.round(s / (86400 * 365)), 'year');
};

// Shows the date (site time) + a relative hint.
const parseDate = parseSiteDate;

export function DateCell({ value, withTime = true }) {
    const d = parseDate(value);
    if (!d) return value ? <span>{value}</span> : <span style={{ color: 'var(--app-text-faint)' }}>—</span>;
    const main = d.toLocaleDateString(i18n.language || undefined, { day: '2-digit', month: 'short', year: 'numeric' });
    const time = withTime ? d.toLocaleTimeString(i18n.language || undefined, { hour: '2-digit', minute: '2-digit' }) : '';
    return (
        <span className="ui-date" title={d.toLocaleString()}>
            {main}{time && ` · ${time}`}
            <small>{timeAgo(d)}</small>
        </span>
    );
}

export const dateSortValue = (v) => parseDate(v)?.getTime() ?? 0;

// Total matching rows for a paged endpoint — used by KPI tiles on list pages.
export async function countPaged(endpoint, payload = {}) {
    const res = await GetPaged(endpoint, { pageNumber: 1, pageSize: 1, ...payload });
    return res?.totalCount ?? 0;
}

// "06 Nov 2026, 14:42" — accepts ISO or "dd/MM/yyyy HH:mm"; returns the input unchanged if unparseable.
export const formatDateTime = (value, withTime = true) => {
    const d = parseDate(value);
    if (!d) return value || '';
    const date = d.toLocaleDateString(i18n.language || undefined, { day: '2-digit', month: 'short', year: 'numeric' });
    return withTime ? `${date}, ${d.toLocaleTimeString(i18n.language || undefined, { hour: '2-digit', minute: '2-digit' })}` : date;
};
