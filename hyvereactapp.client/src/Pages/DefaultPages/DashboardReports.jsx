import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import {
    Autocomplete, Button, Chip, CircularProgress, Drawer, IconButton, ListItemIcon, ListItemText,
    Menu, MenuItem, Switch, TextField, Tooltip,
} from '@mui/material';
import {
    CalendarCheck as LuCalendarCheck, CalendarClock as LuCalendarClock, ChevronDown as LuChevronDown, CircleAlert as LuCircleAlert,
    CircleCheck as LuCircleCheck, Download as LuDownload, Eye as LuEye, FileSpreadsheet as LuFileSpreadsheet, Mail as LuMail,
    Paperclip as LuPaperclip, Pencil as LuPencil, Plus as LuPlus, Send as LuSend, Trash2 as LuTrash2, User as LuUser, Users as LuUsers, X as LuX,
} from 'lucide-react';
import { GetAction, PostAction } from '../../Services/ApiService';
import { useSnackbar } from '../../Components/SnackbarProvider';
import { useConfirm } from '../../Components/ConfirmDialog';
import { useUser } from '../../Context/UserContext';
import Modal from '../../Components/ui/Modal';
import { timeAgo } from '../../Components/ui/cells';
import './DashboardReports.css';
import { parseSiteDate } from '../../Components/ui/cells';

/*
  Dashboard exports (like Shahin's dashboard):
    • ExportMenu     — "Export" button: download Excel for the selected period, or open the schedules
    • ReportsDrawer  — scheduled e-mail reports: daily (yesterday), weekly (last 7 days), monthly (last month),
                       sent by the server with an optional Excel workbook attached.
*/

const API = '/api/DashboardReports';
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } })();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RECIPIENTS = 20;

const errText = (res, fallback) => (typeof res?.error === 'string' ? res.error : res?.error?.message) || fallback;
const pad = (n) => String(n).padStart(2, '0');
const toHHMM = (mins) => `${pad(Math.floor((mins || 0) / 60))}:${pad((mins || 0) % 60)}`;
const fromHHMM = (s) => { const [h, m] = String(s || '08:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const splitEmails = (raw) => String(raw || '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);

function useWeekdays(lang) {
    return useMemo(() => {
        const base = new Date(2024, 0, 7); // a Sunday
        const long = new Intl.DateTimeFormat(lang, { weekday: 'long' });
        const short = new Intl.DateTimeFormat(lang, { weekday: 'short' });
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(base); d.setDate(base.getDate() + i);
            return { i, long: long.format(d), short: short.format(d) };
        });
    }, [lang]);
}

function useScheduleText() {
    const { t, i18n } = useTranslation();
    const days = useWeekdays(i18n.language);
    return useCallback((r) => {
        const time = toHHMM(r.sendAtMinutes);
        if (r.frequency === 'weekly') return t('REP_EVERY_WEEK', 'Every {{day}} at {{time}}', { day: days[r.dayOfWeek ?? 1]?.long, time });
        if (r.frequency === 'monthly') return t('REP_EVERY_MONTH', 'Monthly on day {{day}} at {{time}}', { day: r.dayOfMonth || 1, time });
        return t('REP_EVERY_DAY', 'Every day at {{time}}', { time });
    }, [t, days]);
}

const fmtNext = (d, lang) => {
    if (!d) return '';
    const date = parseSiteDate(d);
    if (!date) return '';
    return new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
};

async function downloadBlob(url, body, fallbackName) {
    const res = await axios.post(url, body, { responseType: 'blob' });
    const cd = res.headers['content-disposition'] || '';
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
    const name = m ? decodeURIComponent(m[1]) : fallbackName;
    const href = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = href; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/* ============================================================== Export menu */
export function ExportMenu({ days, onOpenReports }) {
    const { t, i18n } = useTranslation();
    const { showMessage } = useSnackbar();
    const [anchor, setAnchor] = useState(null);
    const [busy, setBusy] = useState(false);

    const downloadExcel = async () => {
        setAnchor(null);
        setBusy(true);
        try {
            await downloadBlob(`${API}/Export`, { days, timeZoneId: TZ, language: i18n.language }, 'Dashboard.xlsx');
            showMessage(t('REP_EXCEL_READY', 'Excel workbook downloaded'), 'success');
        } catch {
            showMessage(t('REP_EXCEL_FAILED', 'Could not create the Excel workbook. Please try again.'), 'error');
        }
        setBusy(false);
    };

    return (
        <>
            <button type="button" className="dash-export-btn" onClick={(e) => setAnchor(e.currentTarget)} aria-haspopup="menu" disabled={busy}>
                {busy ? <CircularProgress size={14} color="inherit" /> : <LuDownload />}
                <span>{t('EXPORT', 'Export')}</span>
                <LuChevronDown className="dash-export-caret" />
            </button>
            <Menu
                anchorEl={anchor}
                open={!!anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ paper: { className: 'rep-menu' } }}
            >
                <MenuItem onClick={downloadExcel}>
                    <ListItemIcon className="rep-menu-icon green"><LuFileSpreadsheet /></ListItemIcon>
                    <ListItemText
                        primary={t('REP_DOWNLOAD_EXCEL', 'Excel workbook')}
                        secondary={t('REP_DOWNLOAD_EXCEL_SUB_GENERIC', 'Summary, new users and failed sign-ins for the last {{n}} days', { n: days })}
                    />
                </MenuItem>
                <MenuItem onClick={() => { setAnchor(null); onOpenReports(); }}>
                    <ListItemIcon className="rep-menu-icon blue"><LuCalendarClock /></ListItemIcon>
                    <ListItemText
                        primary={t('REP_SCHEDULED', 'Scheduled e-mail reports…')}
                        secondary={t('REP_SCHEDULED_SUB', 'Send this dashboard daily, weekly or monthly')}
                    />
                </MenuItem>
            </Menu>
        </>
    );
}

/* ============================================================== Reports drawer */
const blankForm = (email) => ({
    id: null, name: '', frequency: 'weekly', dayOfWeek: 1, dayOfMonth: 1, sendAtMinutes: 8 * 60,
    recipients: email ? [email] : [], language: 'en', attachExcel: true, isEnabled: true,
});

export function ReportsDrawer({ open, onClose }) {
    const { t, i18n } = useTranslation();
    const isRTL = i18n.language === 'ar';
    const { showMessage } = useSnackbar();
    const confirm = useConfirm();
    const { user } = useUser();
    const scheduleText = useScheduleText();
    const weekdays = useWeekdays(i18n.language);

    const [reports, setReports] = useState(null);
    const [form, setForm] = useState(null);       // null = list view
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [sending, setSending] = useState({});
    const [preview, setPreview] = useState(null); // { html, subject } | 'loading'
    const [recipientInput, setRecipientInput] = useState('');

    const load = useCallback(async () => {
        const res = await GetAction(API);
        setReports(Array.isArray(res) ? res : []);
    }, []);

    useEffect(() => { if (open) { load(); setForm(null); } }, [open, load]);

    const frequencies = [
        { id: 'daily', label: t('REP_DAILY', 'Daily'), hint: t('REP_DAILY_HINT', "Yesterday's numbers") },
        { id: 'weekly', label: t('REP_WEEKLY', 'Weekly'), hint: t('REP_WEEKLY_HINT', 'The last 7 days') },
        { id: 'monthly', label: t('REP_MONTHLY', 'Monthly'), hint: t('REP_MONTHLY_HINT', 'The previous month') },
    ];

    const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined, form: undefined })); };

    const newReport = () => {
        setErrors({});
        setRecipientInput('');
        setForm({ ...blankForm(user?.email), language: isRTL ? 'ar' : 'en', name: t('REP_DEFAULT_NAME', 'Weekly dashboard') });
    };
    const editReport = (r) => {
        setErrors({});
        setRecipientInput('');
        setForm({ ...r, recipients: splitEmails(r.recipients) });
    };

    // keep the default name in step with the frequency until the user types their own
    const defaultNames = { daily: t('REP_DEFAULT_NAME_DAILY', 'Daily dashboard'), weekly: t('REP_DEFAULT_NAME', 'Weekly dashboard'), monthly: t('REP_DEFAULT_NAME_MONTHLY', 'Monthly dashboard') };
    const pickFrequency = (id) => setForm((f) => ({
        ...f, frequency: id,
        name: !f.id && Object.values(defaultNames).includes(f.name) ? defaultNames[id] : f.name,
    }));

    const allRecipients = (f = form) => {
        const pending = splitEmails(recipientInput);
        return [...new Set([...(f?.recipients || []), ...pending].map((e) => e.trim()).filter(Boolean))];
    };

    const validate = () => {
        const e = {};
        const list = allRecipients();
        if (!form.name.trim()) e.name = t('REP_ERR_NAME', 'Give the report a name');
        if (list.length === 0) e.recipients = t('REP_ERR_NO_RECIPIENTS', 'Add at least one e-mail address');
        else if (list.some((x) => !EMAIL_RE.test(x))) e.recipients = t('REP_ERR_BAD_EMAIL', 'Fix the addresses marked in red');
        else if (list.length > MAX_RECIPIENTS) e.recipients = t('REP_ERR_TOO_MANY', 'At most {{n}} recipients', { n: MAX_RECIPIENTS });
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const save = async () => {
        if (!validate()) return;
        setSaving(true);
        const list = allRecipients();
        const res = await PostAction(`${API}/Save`, { ...form, recipients: list.join(', '), timeZoneId: TZ });
        setSaving(false);
        if (res.success) {
            showMessage(form.id ? t('REP_SAVED', 'Report updated') : t('REP_CREATED', 'Report scheduled'), 'success');
            setForm(null);
            load();
        } else {
            setErrors({ form: errText(res, t('REP_SAVE_FAILED', 'Could not save the report')) });
        }
    };

    const toggle = async (r, enabled) => {
        setReports((list) => list.map((x) => (x.id === r.id ? { ...x, isEnabled: enabled } : x)));
        const res = await PostAction(`${API}/${r.id}/Toggle`, { enabled });
        if (res.success) {
            setReports((list) => list.map((x) => (x.id === r.id ? res.data : x)));
            showMessage(enabled ? t('REP_RESUMED', 'Report resumed') : t('REP_PAUSED', 'Report paused'), 'success');
        } else {
            showMessage(errText(res, t('REP_SAVE_FAILED', 'Could not save the report')), 'error');
            load();
        }
    };

    const sendNow = async (r) => {
        const ok = await confirm({
            title: t('REP_SEND_NOW_TITLE', 'Send this report now?'),
            message: t('REP_SEND_NOW_DESC', 'It goes to {{n}} recipient(s) right away. The schedule does not change.', { n: splitEmails(r.recipients).length }),
            confirmText: t('REP_SEND_NOW', 'Send now'),
            variant: 'info',
        });
        if (!ok) return;
        setSending((s) => ({ ...s, [r.id]: true }));
        const res = await PostAction(`${API}/${r.id}/Send`, {});
        setSending((s) => ({ ...s, [r.id]: false }));
        if (res.success) showMessage(t('REP_SENT', 'Report sent'), 'success');
        else showMessage(errText(res, t('REP_SEND_FAILED', 'The report could not be sent')), 'error');
        load();
    };

    const remove = async (r) => {
        const ok = await confirm({
            title: t('REP_DELETE_TITLE', 'Delete this report?'),
            message: t('REP_DELETE_DESC', '"{{name}}" will stop being sent. This cannot be undone.', { name: r.name }),
            confirmText: t('DELETE', 'Delete'),
            variant: 'danger',
        });
        if (!ok) return;
        const res = await PostAction(`${API}/${r.id}/Delete`, {});
        if (res.success) { showMessage(t('REP_DELETED', 'Report deleted'), 'success'); load(); }
        else showMessage(errText(res, t('REP_DELETE_FAILED', 'Could not delete the report')), 'error');
    };

    const openPreview = async (src) => {
        setPreview('loading');
        const res = await PostAction(`${API}/Preview`, {
            name: src.name, frequency: src.frequency, language: src.language, attachExcel: src.attachExcel, timeZoneId: TZ,
        });
        if (res.success) setPreview(res.data);
        else { setPreview(null); showMessage(errText(res, t('REP_PREVIEW_FAILED', 'Could not build the preview')), 'error'); }
    };

    const coverage = (f) => (f === 'daily'
        ? t('REP_COVERS_DAILY', 'Covers the previous day')
        : f === 'monthly'
            ? t('REP_COVERS_MONTHLY', 'Covers the previous calendar month')
            : t('REP_COVERS_WEEKLY', 'Covers the 7 days before the send day'));

    /* ---------------------------------------------------------- render */
    return (
        <>
            <Drawer
                anchor={isRTL ? 'left' : 'right'}
                open={open}
                onClose={onClose}
                slotProps={{ paper: { className: 'ui-drawer rep-drawer' } }}
            >
                <div className="ui-drawer-head">
                    <div className="rep-head">
                        <div className="ui-drawer-title"><LuMail />{form ? (form.id ? t('REP_EDIT', 'Edit report') : t('REP_NEW', 'New report')) : t('REP_TITLE', 'Scheduled reports')}</div>
                        <div className="rep-head-sub">
                            {form ? t('REP_FORM_SUB', 'The dashboard summary, by e-mail, on a schedule') : t('REP_LIST_SUB', 'Get the dashboard in your inbox every day, week or month')}
                        </div>
                    </div>
                    <IconButton size="small" onClick={onClose} aria-label={t('CLOSE', 'Close')}><LuX /></IconButton>
                </div>

                {!form && (
                    <div className="ui-drawer-body rep-body">
                        <Button variant="contained" startIcon={<LuPlus />} onClick={newReport} fullWidth className="rep-new">
                            {t('REP_NEW', 'New report')}
                        </Button>

                        {reports === null && <div className="rep-loading"><CircularProgress size={22} /></div>}

                        {reports?.length === 0 && (
                            <div className="rep-empty">
                                <div className="rep-empty-icon"><LuCalendarClock /></div>
                                <b>{t('REP_EMPTY_TITLE', 'No scheduled reports yet')}</b>
                                <span>{t('REP_EMPTY_DESC_GENERIC', 'Create one to receive user, sign-in and activity metrics by e-mail, with the full Excel workbook attached.')}</span>
                            </div>
                        )}

                        {reports?.length > 0 && (
                            <ul className="rep-list">
                                {reports.map((r) => {
                                    const n = splitEmails(r.recipients).length;
                                    return (
                                        <li key={r.id} className={r.isEnabled ? '' : 'off'}>
                                            <div className="rep-top">
                                                <div className="rep-main">
                                                    <b>{r.name}</b>
                                                    <span>{scheduleText(r)}</span>
                                                </div>
                                                <Tooltip title={r.isEnabled ? t('REP_ON_HINT', 'On — turn off to pause it') : t('REP_OFF_HINT', 'Paused — turn on to send it again')}>
                                                    <Switch size="small" checked={!!r.isEnabled} onChange={(e) => toggle(r, e.target.checked)} />
                                                </Tooltip>
                                            </div>
                                            <div className="rep-meta">
                                                <span><LuUsers />{t('REP_N_RECIPIENTS', '{{count}} recipients', { count: n })}</span>
                                                {r.attachExcel && <span><LuPaperclip />{t('REP_EXCEL', 'Excel')}</span>}
                                                {r.isEnabled && r.nextRunUtc && <span><LuCalendarCheck />{t('REP_NEXT', 'Next')} {fmtNext(r.nextRunUtc, i18n.language)}</span>}
                                                {!r.isMine && r.ownerName && <span><LuUser />{r.ownerName}</span>}
                                            </div>
                                            {r.lastStatus && (
                                                <div className={`rep-status ${r.lastOk ? 'good' : 'bad'}`}>
                                                    {r.lastOk ? <LuCircleCheck /> : <LuCircleAlert />}
                                                    <span>{r.lastStatus}{r.lastSentUtc ? ` · ${t('REP_LAST_SENT', 'last sent')} ${timeAgo(r.lastSentUtc)}` : ''}</span>
                                                </div>
                                            )}
                                            <div className="rep-actions">
                                                <Button size="small" color="inherit" startIcon={<LuPencil />} onClick={() => editReport(r)}>{t('EDIT', 'Edit')}</Button>
                                                <Button size="small" color="inherit" startIcon={<LuEye />} onClick={() => openPreview(r)}>{t('REP_PREVIEW', 'Preview')}</Button>
                                                <Button size="small" color="inherit" startIcon={sending[r.id] ? <CircularProgress size={12} color="inherit" /> : <LuSend />} disabled={!!sending[r.id]} onClick={() => sendNow(r)}>
                                                    {sending[r.id] ? t('REP_SENDING', 'Sending…') : t('REP_SEND_NOW', 'Send now')}
                                                </Button>
                                                <span className="rep-spacer" />
                                                <Tooltip title={t('DELETE', 'Delete')}>
                                                    <IconButton size="small" className="rep-del" onClick={() => remove(r)} aria-label={t('DELETE', 'Delete')}><LuTrash2 /></IconButton>
                                                </Tooltip>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                )}

                {form && (
                    <>
                        <div className="ui-drawer-body rep-body rep-form">
                            <TextField
                                label={t('REP_NAME', 'Report name')}
                                value={form.name}
                                onChange={(e) => set('name', e.target.value)}
                                error={!!errors.name}
                                helperText={errors.name}
                                size="small"
                                fullWidth
                                autoFocus
                                slotProps={{
                                    htmlInput: { maxLength: 120 }
                                }}
                            />

                            <div className="rep-field">
                                <span className="rep-label">{t('REP_HOW_OFTEN', 'How often')}</span>
                                <div className="rep-choice">
                                    {frequencies.map((f) => (
                                        <button type="button" key={f.id} className={form.frequency === f.id ? 'on' : ''} onClick={() => pickFrequency(f.id)}>
                                            <b>{f.label}</b><small>{f.hint}</small>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {form.frequency === 'weekly' && (
                                <div className="rep-field">
                                    <span className="rep-label">{t('REP_ON_DAY', 'On')}</span>
                                    <div className="rep-days">
                                        {weekdays.map((d) => (
                                            <button type="button" key={d.i} title={d.long} className={form.dayOfWeek === d.i ? 'on' : ''} onClick={() => set('dayOfWeek', d.i)}>{d.short}</button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="rep-row">
                                {form.frequency === 'monthly' && (
                                    <TextField
                                        select
                                        label={t('REP_DAY_OF_MONTH', 'Day of the month')}
                                        value={form.dayOfMonth}
                                        onChange={(e) => set('dayOfMonth', Number(e.target.value))}
                                        size="small"
                                        fullWidth
                                        slotProps={{
                                            select: { MenuProps: { slotProps: { paper: { style: { maxHeight: 280 } } } } }
                                        }}
                                    >
                                        {Array.from({ length: 28 }, (_, i) => <MenuItem key={i + 1} value={i + 1}>{i + 1}</MenuItem>)}
                                    </TextField>
                                )}
                                <TextField
                                    type="time"
                                    label={t('REP_AT', 'Send at')}
                                    value={toHHMM(form.sendAtMinutes)}
                                    onChange={(e) => set('sendAtMinutes', fromHHMM(e.target.value))}
                                    size="small"
                                    fullWidth
                                    helperText={TZ}
                                    slotProps={{
                                        htmlInput: { step: 300 }
                                    }}
                                />
                            </div>

                            <Autocomplete
                                multiple
                                freeSolo
                                options={[]}
                                value={form.recipients}
                                inputValue={recipientInput}
                                onInputChange={(e, v) => {
                                    // typing a separator turns what came before it into a chip
                                    if (/[\s,;]/.test(v)) {
                                        const parts = splitEmails(v);
                                        const last = /[\s,;]$/.test(v) ? '' : parts.pop() || '';
                                        if (parts.length) set('recipients', [...new Set([...form.recipients, ...parts])]);
                                        setRecipientInput(last);
                                    } else setRecipientInput(v);
                                }}
                                onChange={(e, v) => set('recipients', [...new Set(v.flatMap(splitEmails))])}
                                onBlur={() => {
                                    const parts = splitEmails(recipientInput);
                                    if (parts.length) { set('recipients', [...new Set([...form.recipients, ...parts])]); setRecipientInput(''); }
                                }}
                                renderValue={(value, getItemProps) => value.map((email, index) => {
                                    const { key, ...rest } = getItemProps({ index });
                                    return <Chip key={key} size="small" label={email} color={EMAIL_RE.test(email) ? 'default' : 'error'} variant={EMAIL_RE.test(email) ? 'filled' : 'outlined'} {...rest} />;
                                })}
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        label={t('REP_SEND_TO', 'Send to')}
                                        placeholder={form.recipients.length ? '' : 'name@company.com'}
                                        size="small"
                                        error={!!errors.recipients}
                                        helperText={errors.recipients || t('REP_SEND_TO_HINT', 'Press Enter or comma after each address · up to {{n}}', { n: MAX_RECIPIENTS })}
                                    />
                                )}
                            />

                            <TextField
                                select
                                label={t('REP_LANGUAGE', 'E-mail language')}
                                value={form.language || 'en'}
                                onChange={(e) => set('language', e.target.value)}
                                size="small"
                                fullWidth
                            >
                                <MenuItem value="en">English</MenuItem>
                                <MenuItem value="ar">العربية</MenuItem>
                            </TextField>

                            <div className="rep-switches">
                                <label className="rep-switch">
                                    <div>
                                        <b>{t('REP_ATTACH_EXCEL', 'Attach Excel workbook')}</b>
                                        <span>{t('REP_ATTACH_EXCEL_HINT_GENERIC', 'Every new user and failed sign-in of the period, plus the summary')}</span>
                                    </div>
                                    <Switch size="small" checked={!!form.attachExcel} onChange={(e) => set('attachExcel', e.target.checked)} />
                                </label>
                                <label className="rep-switch">
                                    <div>
                                        <b>{t('REP_ENABLED', 'Send on schedule')}</b>
                                        <span>{t('REP_ENABLED_HINT', 'Turn off to pause automatic sending. The report and its settings are kept.')}</span>
                                    </div>
                                    <Switch size="small" checked={!!form.isEnabled} onChange={(e) => set('isEnabled', e.target.checked)} />
                                </label>
                            </div>

                            <div className="rep-summary">
                                <LuCalendarCheck />
                                <div>
                                    <b>{scheduleText(form)}</b>
                                    <span>{coverage(form.frequency)}</span>
                                </div>
                            </div>

                            {errors.form && <div className="rep-error"><LuCircleAlert />{errors.form}</div>}
                        </div>

                        <div className="rep-foot">
                            <Button color="inherit" startIcon={<LuEye />} onClick={() => openPreview(form)}>{t('REP_PREVIEW', 'Preview')}</Button>
                            <span className="rep-spacer" />
                            <Button color="inherit" onClick={() => setForm(null)} disabled={saving}>{t('CANCEL', 'Cancel')}</Button>
                            <Button variant="contained" onClick={save} disabled={saving} startIcon={saving ? <CircularProgress size={14} color="inherit" /> : null}>
                                {form.id ? t('SAVE_CHANGES', 'Save changes') : t('REP_SCHEDULE', 'Schedule report')}
                            </Button>
                        </div>
                    </>
                )}
            </Drawer>

            <Modal
                open={!!preview}
                onClose={() => setPreview(null)}
                title={t('REP_PREVIEW_TITLE', 'E-mail preview')}
                subtitle={preview && preview !== 'loading' ? preview.subject : undefined}
                maxWidth="md"
                hideFooter
            >
                {preview === 'loading'
                    ? <div className="rep-loading"><CircularProgress size={24} /></div>
                    : preview && <iframe title="preview" className="rep-preview-frame" srcDoc={preview.html} sandbox="" />}
            </Modal>
        </>
    );
}
