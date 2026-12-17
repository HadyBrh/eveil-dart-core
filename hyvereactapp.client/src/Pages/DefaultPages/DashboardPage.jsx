import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    ComposedChart, Area, Bar,
} from 'recharts';

import { useUser } from '../../Context/UserContext';
import { PostAction } from '../../Services/ApiService';
import { useSnackbar } from '../../Components/SnackbarProvider';
import {
    Activity as LuActivity, ArrowDown as LuArrowDown, ArrowUp as LuArrowUp, ChevronRight as LuChevronRight,
    CircleCheck as LuCircleCheck, FilePen as LuFilePen, History as LuHistory, KeyRound as LuKeyRound, Languages as LuLanguages,
    LogIn as LuLogIn, MapPin as LuMapPin, Minus as LuMinus, MonitorSmartphone as LuMonitorSmartphone, RefreshCw as LuRefreshCw,
    ShieldAlert as LuShieldAlert, SlidersHorizontal as LuSlidersHorizontal, UserPlus as LuUserPlus, UserX as LuUserX, Users as LuUsers,
} from 'lucide-react';

import { ExportMenu, ReportsDrawer } from './DashboardReports';
import './DashboardPage.css';
import { parseSiteDate, siteNow } from '../../Components/ui/cells';

/* ============================ palette ============================ */
// Observable-10 categorical palette: muted, distinguishable, colorblind-tested.
const LIGHT_PALETTE = ['#4269d0', '#3ca951', '#efb118', '#a463f2', '#ff725c', '#6cc5b0', '#9498a0', '#97bbf5'];
// Same hues, lifted for dark surfaces so lines/bars keep their contrast.
const DARK_PALETTE = ['#6b8ff0', '#4cc265', '#f5c242', '#b88bf6', '#ff8a76', '#7fd6c2', '#a8adb7', '#a9c6f8'];
// Mutable on purpose: useChartTheme swaps it in place when the theme changes.
const PALETTE = [...LIGHT_PALETTE];
const isDarkTheme = () => typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
const syncPalette = () => { PALETTE.splice(0, PALETTE.length, ...(isDarkTheme() ? DARK_PALETTE : LIGHT_PALETTE)); };

// Reserved status colors (never reused as a series color).
const STATUS = {
    success: '#16a34a',
    warning: '#d97706',
    danger: '#dc2626',
    info: '#2563eb',
    neutral: '#94a3b8',
};

/* ============================ formatters ============================ */
const nf = new Intl.NumberFormat(undefined);
const fmtNum = (n) => nf.format(Math.round(Number(n) || 0));
const fmtPct = (p) => `${p >= 0 ? '+' : ''}${(Number(p) || 0).toFixed(1)}%`;

function timeAgo(dateStr, t) {
    const d = parseSiteDate(dateStr);
    if (!d) return '';
    const s = Math.floor((siteNow().getTime() - d.getTime()) / 1000);
    if (s < 60) return t('TIME_JUST_NOW', 'just now');
    const m = Math.floor(s / 60);
    if (m < 60) return t('TIME_MINUTES_AGO', { count: m, defaultValue: '{{count}}m ago' });
    const h = Math.floor(m / 60);
    if (h < 24) return t('TIME_HOURS_AGO', { count: h, defaultValue: '{{count}}h ago' });
    const days = Math.floor(h / 24);
    if (days < 30) return t('TIME_DAYS_AGO', { count: days, defaultValue: '{{count}}d ago' });
    return d.toLocaleDateString();
}

const shortDate = (s) => {
    const d = parseSiteDate(s);
    return !d ? s : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

/* Self-updating "Nm ago" label. Owns its own timer so only this span re-renders. */
function UpdatedAgo({ date }) {
    const { t } = useTranslation();
    const [, setTick] = useState(0);
    useEffect(() => {
        const bump = () => setTick((n) => (n + 1) % 1e9);
        const id = setInterval(bump, 5000);
        const onVisible = () => { if (document.visibilityState === 'visible') bump(); };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', bump);
        return () => {
            clearInterval(id);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', bump);
        };
    }, []);
    return <span>{timeAgo(date, t)}</span>;
}

/* ============================ theme colors for charts ============================ */
function useChartTheme() {
    const read = useCallback(() => {
        const cs = getComputedStyle(document.documentElement);
        const g = (v, f) => (cs.getPropertyValue(v) || '').trim() || f;
        syncPalette();
        return {
            dark: isDarkTheme(),
            text: g('--app-text', '#222'),
            muted: g('--app-text-muted', '#767676'),
            grid: g('--app-border', '#e6e6e6'),
            surface: g('--app-surface', '#fff'),
            primary: g('--app-primary', '#000'),
        };
    }, []);
    const [colors, setColors] = useState(read);
    useEffect(() => {
        const obs = new MutationObserver(() => setColors(read()));
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        return () => obs.disconnect();
    }, [read]);
    return colors;
}

/* ============================ small pieces ============================ */
function ChartTooltip({ active, payload, label, valueFmt = fmtNum }) {
    if (!active || !payload || !payload.length) return null;
    return (
        <div className="dash-tt">
            {label != null && <div className="dash-tt-label">{label}</div>}
            {payload.map((p, i) => (
                <div className="dash-tt-row" key={i}>
                    <span className="swatch" style={{ background: p.color || p.fill }} />
                    <span>{p.name}</span>
                    <b>{valueFmt(p.value, p)}</b>
                </div>
            ))}
        </div>
    );
}

function Card({ title, subtitle, action, children, className = '', style }) {
    return (
        <section className={`dash-card ${className}`} style={style}>
            {(title || action) && (
                <div className="dash-card-head">
                    <div>
                        {title && <h3 className="dash-card-title">{title}</h3>}
                        {subtitle && <div className="dash-card-sub">{subtitle}</div>}
                    </div>
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

// upIsGood = false for metrics where a rise is bad news (failed sign-ins).
function Delta({ pct, upIsGood = true }) {
    if (pct == null) {
        return <span className="dash-delta flat"><LuMinus style={{ fontSize: 14 }} /> —</span>;
    }
    const up = pct >= 0;
    return (
        <span className={`dash-delta ${up === upIsGood ? 'up' : 'down'}`}>
            {up ? <LuArrowUp style={{ fontSize: 13 }} /> : <LuArrowDown style={{ fontSize: 13 }} />}
            {fmtPct(pct)}
        </span>
    );
}

function Kpi({ label, value, delta, upIsGood, accent, icon, caption, danger }) {
    return (
        <div
            className={`dash-card dash-kpi${danger ? ' danger' : ''}`}
            style={{ '--kpi-accent': danger ? 'var(--app-error, #e11900)' : accent }}
        >
            <div className="dash-kpi-row">
                <span className="dash-kpi-label">{label}</span>
                <span className="dash-kpi-icon">{icon}</span>
            </div>
            <div className="dash-kpi-value">{value}</div>
            <div className="dash-kpi-row">
                {delta !== undefined ? <Delta pct={delta} upIsGood={upIsGood} /> : <span />}
                {caption && <span className="dash-kpi-caption">{caption}</span>}
            </div>
        </div>
    );
}

function Leaderboard({ rows, max, valueFmt = fmtNum }) {
    if (!rows || !rows.length) return <Empty />;
    return (
        <div className="dash-list">
            {rows.map((r, i) => {
                const pct = max > 0 ? Math.max(4, (r.value / max) * 100) : 0;
                return (
                    <div className="dash-row" key={r.key ?? i}>
                        <span className={`dash-rank ${i < 3 ? 'top' : ''}`}>{i + 1}</span>
                        <div className="dash-row-main">
                            <div className="dash-row-name">{r.name || '—'}</div>
                            <div className="dash-bar">
                                <span style={{ width: `${pct}%`, '--bar-color': 'var(--app-text-2)' }} />
                            </div>
                        </div>
                        <span className="dash-row-value">{valueFmt(r.value)}</span>
                    </div>
                );
            })}
        </div>
    );
}

function Empty({ text }) {
    const { t } = useTranslation();
    return <div className="dash-empty">{text || t('DASH_NO_DATA', 'No data yet')}</div>;
}

function DonutCard({ title, subtitle, data, valueFmt = fmtNum }) {
    const { t } = useTranslation();
    const total = data.reduce((s, d) => s + d.value, 0);
    return (
        <Card title={title} subtitle={subtitle}>
            {total === 0 ? <Empty /> : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', width: 170, height: 170, flex: '0 0 auto' }}>
                        <ResponsiveContainer debounce={200} width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={data} dataKey="value" nameKey="name"
                                    innerRadius={54} outerRadius={78} paddingAngle={2} strokeWidth={2}
                                    stroke="var(--app-surface)"
                                >
                                    {data.map((d, i) => (
                                        <Cell key={i} fill={d.color || PALETTE[i % PALETTE.length]} />
                                    ))}
                                </Pie>
                                <Tooltip content={<ChartTooltip valueFmt={valueFmt} />} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div style={{
                            position: 'absolute', inset: 0, display: 'grid',
                            placeItems: 'center', pointerEvents: 'none', textAlign: 'center',
                        }}>
                            <div>
                                <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{fmtNum(total)}</div>
                                <div style={{ fontSize: 11, color: 'var(--app-text-muted)' }}>{t('DASH_TOTAL_LOWER', 'total')}</div>
                            </div>
                        </div>
                    </div>
                    <div className="dash-legend" style={{ flex: 1, marginTop: 0, flexDirection: 'column', gap: 8 }}>
                        {data.map((d, i) => (
                            <div className="dash-legend-item" key={i} style={{ justifyContent: 'space-between', width: '100%' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                                    <span className="swatch" style={{ background: d.color || PALETTE[i % PALETTE.length] }} />
                                    {d.name}
                                </span>
                                <b>{valueFmt(d.value)}</b>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </Card>
    );
}

/* sign-in result → color */
function resultColor(key) {
    switch (key) {
        case 'Success': return STATUS.success;
        case 'VerificationRequired': return STATUS.info;
        case 'Locked': return STATUS.warning;
        case 'Failed':
        case 'BlockedIp': return STATUS.danger;
        default: return STATUS.neutral;
    }
}

/* action → color + verb for the audit feed */
function actionColor(action) {
    const a = (action || '').toLowerCase();
    if (a.includes('add') || a.includes('create')) return STATUS.success;
    if (a.includes('delete')) return STATUS.danger;
    if (a.includes('update') || a.includes('edit')) return STATUS.info;
    return STATUS.neutral;
}
function actionVerb(action, t) {
    const a = (action || '').toLowerCase();
    if (a.includes('add') || a.includes('create')) return t('DASH_ACT_CREATED', 'created a');
    if (a.includes('delete')) return t('DASH_ACT_DELETED', 'deleted a');
    if (a.includes('update') || a.includes('edit')) return t('DASH_ACT_UPDATED', 'updated a');
    if (a.includes('restore')) return t('DASH_ACT_RESTORED', 'restored a');
    return t('DASH_ACT_CHANGED', 'changed a');
}

/* ============================ page ============================ */
const RANGES = [7, 30, 90];

const greeting = (t) => {
    const h = siteNow().getHours();
    if (h < 12) return t('GOOD_MORNING', 'Good morning');
    if (h < 18) return t('GOOD_AFTERNOON', 'Good afternoon');
    return t('GOOD_EVENING', 'Good evening');
};

export default function DashboardPage() {
    const { t } = useTranslation();
    const { user } = useUser();
    const firstName = user?.firstName || (user?.fullName || '').split(' ')[0] || '';
    const navigate = useNavigate();
    const { showMessage } = useSnackbar();
    const chart = useChartTheme();

    const [days, setDays] = useState(30);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [reportsOpen, setReportsOpen] = useState(false);

    const load = useCallback(async (d, silent) => {
        silent ? setRefreshing(true) : setLoading(true);
        setError('');
        const res = await PostAction('/api/Dashboard/GetDashboard', { days: d });
        if (res?.success) {
            setData(res.data);
        } else {
            const msg = typeof res?.error === 'string' ? res.error : t('DASH_LOAD_ERROR', 'Failed to load dashboard data.');
            setError(msg);
            showMessage(msg, 'error');
        }
        setLoading(false);
        setRefreshing(false);
    }, [t, showMessage]);

    useEffect(() => { load(days, false); }, [days, load]);

    const axisProps = useMemo(() => ({
        tick: { fill: chart.muted, fontSize: 12 },
        tickLine: false,
        axisLine: false,
    }), [chart]);

    /* ---------------- loading skeleton ---------------- */
    if (loading) {
        return (
            <div className="dash">
                <div className="dash-header">
                    <div>
                        <div className="dash-skel" style={{ width: 260, height: 30 }} />
                        <div className="dash-skel" style={{ width: 180, height: 16, marginTop: 10 }} />
                    </div>
                </div>
                <div className="dash-grid dash-kpis">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div className="dash-skel" key={i} style={{ height: 130 }} />
                    ))}
                </div>
                <div className="dash-grid dash-cols-2">
                    <div className="dash-skel" style={{ height: 320 }} />
                    <div className="dash-skel" style={{ height: 320 }} />
                </div>
            </div>
        );
    }

    if (error && !data) {
        return (
            <div className="dash">
                <Card title={t('DASH_TITLE', 'Dashboard')}>
                    <Empty text={error} />
                    <div style={{ textAlign: 'center', marginTop: 12 }}>
                        <button className="dash-range" onClick={() => load(days, false)} style={{ cursor: 'pointer', padding: '8px 20px' }}>
                            {t('DASH_RETRY', 'Retry')}
                        </button>
                    </div>
                </Card>
            </div>
        );
    }

    const k = data.kpis;
    const c = data.counts;

    /* ---------- derived chart datasets ---------- */
    const trend = (data.activityTrend || []).map((r) => ({ ...r, label: shortDate(r.date) }));
    const byRole = (data.usersByRole || []).map((r) => ({ key: r.role, name: t(`ROLE_${(r.role || '').toUpperCase()}`, r.role), value: r.count }));
    const maxRole = Math.max(1, ...byRole.map((r) => r.value));
    const byResult = (data.signInsByResult || []).map((r) => ({
        name: t(`LOGIN_RESULT_${(r.result || '').toUpperCase()}`, r.label || r.result), value: r.count, color: resultColor(r.result),
    }));

    /* ---------- needs attention (derived from the data already loaded) ---------- */
    const attention = [
        k.failedSignIns.value > 0 && { key: 'logins', tone: 'warning', icon: <LuShieldAlert />, value: fmtNum(k.failedSignIns.value),
            title: t('DASH_ATT_LOGINS', 'Failed sign-ins'), hint: t('DASH_ATT_LOGINS_HINT', 'Review in the login audit'), to: '/loginAudit' },
        c.disabledUsers > 0 && { key: 'disabled', tone: 'info', icon: <LuUserX />, value: fmtNum(c.disabledUsers),
            title: t('DASH_ATT_DISABLED', 'Disabled users'), hint: t('DASH_ATT_DISABLED_HINT', 'Accounts that cannot sign in'), to: '/users' },
    ].filter(Boolean);

    const quickActions = [
        { key: 'users', label: t('USERS', 'Users'), icon: <LuUsers />, to: '/users' },
        { key: 'settings', label: t('SETTINGS', 'Settings'), icon: <LuSlidersHorizontal />, to: '/settings' },
        { key: 'countries', label: t('COUNTRIES', 'Countries'), icon: <LuMapPin />, to: '/countries' },
        { key: 'localization', label: t('LOCALIZATION', 'Localization'), icon: <LuLanguages />, to: '/localization' },
        { key: 'audit', label: t('AUDITLOGS', 'Audit logs'), icon: <LuFilePen />, to: '/auditLogs' },
        { key: 'logins', label: t('LOGINAUDIT', 'Login audit'), icon: <LuKeyRound />, to: '/loginAudit' },
    ];

    return (
        <div className="dash">
            {/* ---------------- header ---------------- */}
            <div className="dash-header">
                <div>
                    <h1 className="dash-title">
                        {t('DASH_TITLE', 'Dashboard')}
                        <span className="dash-live-pill"><span className="dash-live-dot" />{t('DASH_UPDATED', 'updated')} <UpdatedAgo date={data.generatedAt} /></span>
                    </h1>
                    <div className="dash-subtitle">
                        {greeting(t)}{firstName ? `, ${firstName}` : ''} — {t('DASH_SUBTITLE_GENERIC', 'Users, sign-ins and activity at a glance')}
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="dash-range">
                        {RANGES.map((r) => (
                            <button key={r} className={days === r ? 'active' : ''} onClick={() => setDays(r)}>
                                {t('DASH_LAST_N_DAYS', 'Last {{n}}d', { n: r })}
                            </button>
                        ))}
                    </div>
                    <button
                        className={`dash-refresh ${refreshing ? 'spinning' : ''}`}
                        onClick={() => load(days, true)}
                        title={t('DASH_REFRESH', 'Refresh')}
                    >
                        <LuRefreshCw style={{ fontSize: 20 }} />
                    </button>
                    <ExportMenu days={days} onOpenReports={() => setReportsOpen(true)} />
                </div>
            </div>
            <ReportsDrawer open={reportsOpen} onClose={() => setReportsOpen(false)} />

            {/* ---------------- KPI cards ---------------- */}
            <div className="dash-grid dash-kpis dash-stagger">
                <Kpi label={t('DASH_NEW_USERS', 'New users')} value={fmtNum(k.newUsers.value)} delta={k.newUsers.changePct}
                    accent={PALETTE[0]} icon={<LuUserPlus />} caption={t('DASH_VS_PREV', 'vs prev period')} />
                <Kpi label={t('DASH_ACTIVE_USERS', 'Active users')} value={fmtNum(k.activeUsers.value)} delta={k.activeUsers.changePct}
                    accent={PALETTE[1]} icon={<LuActivity />} caption={t('DASH_VS_PREV', 'vs prev period')} />
                <Kpi label={t('DASH_SIGN_INS', 'Successful sign-ins')} value={fmtNum(k.signIns.value)} delta={k.signIns.changePct}
                    accent={PALETTE[5]} icon={<LuLogIn />} caption={t('DASH_VS_PREV', 'vs prev period')} />
                <Kpi label={t('DASH_FAILED_SIGN_INS', 'Failed sign-ins')} value={fmtNum(k.failedSignIns.value)} delta={k.failedSignIns.changePct} upIsGood={false}
                    accent={STATUS.danger} icon={<LuShieldAlert />} caption={t('DASH_VS_PREV', 'vs prev period')} danger={k.failedSignIns.value > 0} />
                <Kpi label={t('DASH_TOTAL_USERS', 'Total users')} value={fmtNum(c.totalUsers)}
                    accent={PALETTE[6]} icon={<LuUsers />} caption={t('DASH_N_DISABLED', '{{n}} disabled', { n: fmtNum(c.disabledUsers) })} />
                <Kpi label={t('DASH_ACTIVE_SESSIONS', 'Active sessions')} value={fmtNum(c.activeSessions)}
                    accent={PALETTE[3]} icon={<LuMonitorSmartphone />} caption={t('DASH_RIGHT_NOW', 'right now')} />
                <Kpi label={t('DASH_AUDIT_CHANGES', 'Data changes')} value={fmtNum(k.auditChanges.value)} delta={k.auditChanges.changePct}
                    accent={PALETTE[2]} icon={<LuHistory />} caption={t('DASH_VS_PREV', 'vs prev period')} />
                <Kpi label={t('DASH_SAVED_ADDRESSES', 'Saved addresses')} value={fmtNum(c.totalAddresses)}
                    accent={PALETTE[7]} icon={<LuMapPin />} caption={t('DASH_ALL_TIME_SHORT', 'all time')} />
            </div>

            {/* ---------------- needs attention + quick actions ---------------- */}
            <div className="dash-grid dash-cols-attn">
                <Card
                    title={t('DASH_ATTENTION', 'Needs attention')}
                    subtitle={t('DASH_ATTENTION_SUB', 'Things waiting on you right now')}
                    action={attention.length > 0 ? <span className="dash-attn-count">{attention.length}</span> : null}
                >
                    {attention.length === 0 ? (
                        <div className="dash-allclear">
                            <LuCircleCheck />
                            <div>
                                <b>{t('DASH_ALL_CLEAR', 'All clear')}</b>
                                <div>{t('DASH_ALL_CLEAR_SUB', 'Nothing needs your attention.')}</div>
                            </div>
                        </div>
                    ) : (
                        <div className="dash-attn">
                            {attention.map((a) => (
                                <button key={a.key} type="button" className={`dash-attn-item tone-${a.tone}`} onClick={() => navigate(a.to)}>
                                    <span className="dash-attn-icon">{a.icon}</span>
                                    <span className="dash-attn-text">
                                        <b>{a.title}</b>
                                        <small>{a.hint}</small>
                                    </span>
                                    <span className="dash-attn-value">{a.value}</span>
                                    <LuChevronRight className="dash-attn-go" />
                                </button>
                            ))}
                        </div>
                    )}
                </Card>
                <Card title={t('DASH_QUICK_ACTIONS', 'Quick actions')} subtitle={t('DASH_QUICK_ACTIONS_SUB', 'Jump straight into common tasks')}>
                    <div className="dash-quick">
                        {quickActions.map((q) => (
                            <button key={q.key} type="button" className="dash-quick-item" onClick={() => navigate(q.to)}>
                                <span className="dash-quick-icon">{q.icon}</span>
                                <span>{q.label}</span>
                            </button>
                        ))}
                    </div>
                </Card>
            </div>

            {/* ---------------- sign-ins & new users trend ---------------- */}
            <div className="dash-grid" style={{ gridTemplateColumns: '1fr' }}>
                <Card
                    title={t('DASH_ACTIVITY_TREND', 'Sign-ins & new users')}
                    subtitle={t('DASH_ACTIVITY_TREND_SUB', 'Daily activity over the selected period')}
                >
                    <ResponsiveContainer debounce={200} width="100%" height={300}>
                        <ComposedChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="signInFill" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={PALETTE[0]} stopOpacity={0.16} />
                                    <stop offset="100%" stopColor={PALETTE[0]} stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                            <XAxis dataKey="label" {...axisProps} minTickGap={24} />
                            <YAxis {...axisProps} width={40} allowDecimals={false} />
                            <Tooltip content={<ChartTooltip />} />
                            <Area type="monotone" dataKey="signIns" name={t('DASH_SIGN_INS', 'Successful sign-ins')}
                                stroke={PALETTE[0]} strokeWidth={2} fill="url(#signInFill)" />
                            <Bar dataKey="newUsers" name={t('DASH_NEW_USERS', 'New users')} fill={PALETTE[1]} radius={[3, 3, 0, 0]} maxBarSize={14} />
                            <Bar dataKey="failed" name={t('DASH_FAILED_SIGN_INS', 'Failed sign-ins')} fill={STATUS.danger} radius={[3, 3, 0, 0]} maxBarSize={14} />
                        </ComposedChart>
                    </ResponsiveContainer>
                    <div className="dash-legend">
                        <span className="dash-legend-item"><span className="swatch" style={{ background: PALETTE[0] }} />{t('DASH_SIGN_INS', 'Successful sign-ins')}</span>
                        <span className="dash-legend-item"><span className="swatch" style={{ background: PALETTE[1] }} />{t('DASH_NEW_USERS', 'New users')}</span>
                        <span className="dash-legend-item"><span className="swatch" style={{ background: STATUS.danger }} />{t('DASH_FAILED_SIGN_INS', 'Failed sign-ins')}</span>
                    </div>
                </Card>
            </div>

            {/* ---------------- users by role + sign-ins by result ---------------- */}
            <div className="dash-grid dash-cols-2">
                <Card title={t('DASH_USERS_BY_ROLE', 'Users by role')} subtitle={t('DASH_USERS_BY_ROLE_SUB', 'All active accounts')}>
                    <Leaderboard rows={byRole} max={maxRole} />
                </Card>
                <DonutCard title={t('DASH_SIGN_INS_BY_RESULT', 'Sign-ins by result')}
                    subtitle={t('DASH_SIGN_INS_BY_RESULT_SUB', 'Over the selected period')} data={byResult} />
            </div>

            {/* ---------------- recent users + failed sign-ins ---------------- */}
            <div className="dash-grid dash-cols-2">
                <Card title={t('DASH_RECENT_USERS', 'Recent users')} subtitle={t('DASH_RECENT_USERS_SUB', 'Newest accounts')}>
                    {(data.recentUsers || []).length === 0 ? <Empty /> : (
                        <div style={{ overflowX: 'auto' }}>
                            <table className="dash-table">
                                <thead>
                                    <tr>
                                        <th>{t('DASH_USER', 'User')}</th>
                                        <th>{t('DASH_ROLES', 'Roles')}</th>
                                        <th>{t('DASH_WHEN', 'When')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.recentUsers.map((u) => (
                                        <tr key={u.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/users')}>
                                            <td>
                                                <b>{u.fullName || '—'}</b>
                                                <div className="dash-row-sub">{u.email || u.phone || ''}</div>
                                            </td>
                                            <td>
                                                {(u.roles || []).map((r) => (
                                                    <span key={r} className="dash-chip" style={{ '--chip-color': PALETTE[0], marginInlineEnd: 4 }}>{t(`ROLE_${r.toUpperCase()}`, r)}</span>
                                                ))}
                                                {u.isDisabled && <span className="dash-chip" style={{ '--chip-color': STATUS.danger }}>{t('DASH_DISABLED', 'Disabled')}</span>}
                                            </td>
                                            <td className="dash-row-sub">{timeAgo(u.date, t)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                <Card title={t('DASH_RECENT_FAILED', 'Recent failed sign-ins')} subtitle={t('DASH_RECENT_FAILED_SUB', 'Latest rejected attempts')}>
                    {(data.recentFailedSignIns || []).length === 0 ? <Empty /> : (
                        <div className="dash-feed">
                            {data.recentFailedSignIns.map((l, i) => (
                                <div className="dash-feed-item" key={i}>
                                    <span className="dash-feed-dot" style={{ '--feed-color': resultColor(l.result) }}>
                                        <LuShieldAlert style={{ fontSize: 14 }} />
                                    </span>
                                    <div className="dash-feed-body">
                                        <div className="dash-feed-title">
                                            <b>{l.userName || t('DASH_UNKNOWN', 'Unknown')}</b>{' · '}
                                            {t(`LOGIN_RESULT_${(l.result || '').toUpperCase()}`, l.resultLabel || l.result)}
                                            {l.reason ? ` — ${l.reason}` : ''}
                                        </div>
                                        <div className="dash-feed-time">
                                            {l.ipAddress || '—'}{l.device ? ` · ${l.device}` : ''} · {timeAgo(l.date, t)}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            </div>

            {/* ---------------- activity feed ---------------- */}
            <Card title={t('DASH_ACTIVITY', 'System activity')} subtitle={t('DASH_ACTIVITY_SUB', 'Latest changes across the system')}>
                {(data.recentActivity || []).length === 0 ? <Empty /> : (
                    <div className="dash-feed">
                        {data.recentActivity.map((a, i) => (
                            <div className="dash-feed-item" key={i}>
                                <span className="dash-feed-dot" style={{ '--feed-color': actionColor(a.action) }}>
                                    <LuHistory style={{ fontSize: 14 }} />
                                </span>
                                <div className="dash-feed-body">
                                    <div className="dash-feed-title">
                                        <b>{a.userName || t('DASH_SYSTEM', 'System')}</b>{' '}
                                        {actionVerb(a.action, t)}{' '}
                                        <b>{a.tableName}</b>
                                    </div>
                                    <div className="dash-feed-time">{timeAgo(a.date, t)}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
}
