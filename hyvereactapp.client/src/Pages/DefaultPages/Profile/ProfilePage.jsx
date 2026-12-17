import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, CircularProgress, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import {
    BadgeCheck as LuBadgeCheck, Cake as LuCake, Calendar as LuCalendar, CircleAlert as LuCircleAlert, CircleCheck as LuCircleCheck,
    Circle as LuCircle, KeyRound as LuKeyRound, MonitorSmartphone as LuMonitorSmartphone, Lock as LuLock, Mail as LuMail, Pencil as LuPencil, Phone as LuPhone,
    ShieldCheck as LuShieldCheck, User as LuUser, UserRound as LuUserRound,
} from 'lucide-react';
import PageHeader from '../../../Components/ui/PageHeader';
import { useUser } from '../../../Context/UserContext';
import ChangePasswordDialog from '../../../Components/ChangePasswordDialog';
import ForgotPasswordModal from '../../../Components/ForgotPasswordModal';
import ContactChangeDialog from '../../../Components/ContactChangeDialog';
import DevicesSessions from '../../../Components/DevicesSessions';
import { GetAction, PostAction } from '../../../Services/ApiService';
import { useSnackbar } from '../../../Components/SnackbarProvider';
import { parseSiteDate, siteTodayIso } from '../../../Components/ui/cells';
import { isAdmin } from '../../../Utilities/roles';
import i18n from '../../../i18n/i18n';
import './ProfilePage.css';

/*
  My profile.
    • Summary: avatar, name, (staff only: role), member since, account-security checklist.
    • Personal information: first / last name, date of birth — edited in place (UpdateProfile).
    • Contact: e-mail and phone with Verified / Verify / Change (ContactChangeDialog — codes,
      undo link, support).
    • Sign-in & security: change password / forgot password.
    • Devices & sessions: where the account is signed in; sign out one / all other devices.
*/

// DOB "0001-01-01" (never set) → empty
const realDate = (v) => {
    const d = parseSiteDate(v);
    return d && d.getFullYear() > 1900 ? d : null;
};
const isoOf = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '');
const longDate = (d) => (d ? d.toLocaleDateString(i18n.language || undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null);
const initials = (u) => {
    const parts = String([u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.fullName || u?.email || '?').trim().split(/\s+/);
    return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0][0] || '?').toUpperCase();
};
const errText = (res, t) => (typeof res?.error === 'string' ? res.error : res?.error?.message) || t('SOMETHING_WENT_WRONG', 'Something went wrong.');

function Section({ id, icon, title, desc, action, children }) {
    return (
        <section className="pf-sec" id={id}>
            <header className="pf-sec-head">
                <span className="pf-sec-icon">{icon}</span>
                <div className="pf-sec-text">
                    <h2>{title}</h2>
                    {desc && <p>{desc}</p>}
                </div>
                {action}
            </header>
            <div className="pf-sec-body">{children}</div>
        </section>
    );
}

function Field({ icon, label, value, children, wide }) {
    return (
        <div className={`pf-field${wide ? ' wide' : ''}`}>
            <span className="pf-field-icon">{icon}</span>
            <div className="pf-field-main">
                <span className="pf-field-label">{label}</span>
                <span className="pf-field-value">{value || <span className="pf-empty">—</span>}</span>
                {children}
            </div>
        </div>
    );
}

function Status({ ok, t }) {
    return ok
        ? <span className="pf-badge ok"><LuBadgeCheck />{t('VERIFIED', 'Verified')}</span>
        : <span className="pf-badge warn"><LuCircleAlert />{t('NOT_VERIFIED', 'Not verified')}</span>;
}

export default function ProfilePage() {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const { user, loadingUser, refreshUser } = useUser();
    const [contact, setContact] = useState(null);
    const [contactDialog, setContactDialog] = useState(null); // { kind, verifyVia }
    const [changeOpen, setChangeOpen] = useState(false);
    const [forgotOpen, setForgotOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({ firstName: '', lastName: '', dateOfBirth: '' });
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState(null);

    const loadContact = useCallback(async () => {
        const res = await GetAction('/api/ContactChange/Options');
        if (res) setContact(res);
    }, []);
    useEffect(() => { loadContact(); }, [loadContact]);

    // a password change asked for from a new sign-in waits 24 h — show it, with Cancel
    const [pendingPw, setPendingPw] = useState(null);
    const [cancellingPw, setCancellingPw] = useState(false);
    const loadPendingPw = useCallback(async () => {
        const res = await GetAction('/api/Auth/PasswordChange');
        setPendingPw(res?.pending ? res : null);
    }, []);
    useEffect(() => { loadPendingPw(); }, [loadPendingPw]);
    const cancelPendingPw = async () => {
        setCancellingPw(true);
        const res = await PostAction('/api/Auth/PasswordChange/CancelMine', {});
        setCancellingPw(false);
        if (!res?.success) { showMessage(t('SOMETHING_WENT_WRONG', 'Something went wrong.'), 'error'); return; }
        showMessage(res.data?.signedOutDevice
            ? t('PW_PENDING_CANCELLED_DEVICE', 'Password change cancelled and {{device}} was signed out.', { device: res.data.signedOutDevice })
            : t('PW_PENDING_CANCELLED', 'Password change cancelled.'), 'success');
        setPendingPw(null);
    };

    const dob = useMemo(() => realDate(user?.dateOfBirth), [user?.dateOfBirth]);
    const since = useMemo(() => realDate(user?.dateCreated), [user?.dateCreated]);

    if (loadingUser || !user) return <div className="pf-loading"><CircularProgress size={26} /></div>;

    const staff = isAdmin(user);
    const roles = Array.isArray(user.roles) ? user.roles : [];
    const email = contact ? contact.email : user.email;
    const phone = (contact && contact.phone) || user.phoneNumberWithCode || user.phoneNumber;

    // account-security checklist
    const checks = [
        { ok: !!(user.firstName && user.lastName), label: t('PF_CHECK_NAME', 'Full name added') },
        { ok: !!dob, label: t('PF_CHECK_DOB', 'Date of birth added') },
        { ok: !!contact?.emailVerified, label: t('PF_CHECK_EMAIL', 'E-mail verified') },
        { ok: !!contact?.phoneVerified, label: t('PF_CHECK_PHONE', 'Phone verified') },
        { ok: contact ? contact.hasPassword !== false : true, label: t('PF_CHECK_PASSWORD', 'Password set') },
    ];
    const done = checks.filter((c) => c.ok).length;
    const pct = Math.round((done / checks.length) * 100);

    const startEdit = () => {
        setForm({ firstName: user.firstName || '', lastName: user.lastName || '', dateOfBirth: isoOf(dob) });
        setFormError(null);
        setEditing(true);
    };
    const save = async () => {
        if (!form.firstName.trim() || !form.lastName.trim()) { setFormError(t('PF_NAME_REQUIRED', 'First and last name are required.')); return; }
        setSaving(true); setFormError(null);
        const res = await PostAction('/api/MyAccount/UpdateProfile', {
            firstName: form.firstName.trim(), lastName: form.lastName.trim(), dateOfBirth: form.dateOfBirth || null,
        });
        setSaving(false);
        if (!res?.success) { setFormError(errText(res, t)); return; }
        setEditing(false);
        showMessage(t('PF_SAVED', 'Your profile was updated.'), 'success');
        await refreshUser?.();
    };

    // the latest allowed birth date: 13 years ago (same rule as the server)
    const maxDob = (() => { const d = siteTodayIso().split('-').map(Number); return `${d[0] - 13}-${String(d[1]).padStart(2, '0')}-${String(d[2]).padStart(2, '0')}`; })();

    return (
        <Box className="pf-page">
            <PageHeader title={t('PROFILE')} subtitle={t('PROFILE_SUBTITLE')} icon={<LuUser />} />

            <div className="pf-grid">
                {/* ================= summary ================= */}
                <aside className="pf-summary">
                    <div className="pf-card pf-id">
                        <div className="pf-cover" />
                        <div className="pf-avatar">{initials(user)}</div>
                        <h1 className="pf-name">{user.fullName || [user.firstName, user.lastName].filter(Boolean).join(' ') || '—'}</h1>
                        {email && <div className="pf-sub ltr">{email}</div>}
                        {staff && roles.length > 0 && (
                            <div className="pf-roles">
                                {roles.map((r) => <span key={r} className="pf-role"><LuShieldCheck />{t(`ROLE_${r}`, r)}</span>)}
                            </div>
                        )}
                        {since && <div className="pf-since"><LuCalendar />{t('PF_MEMBER_SINCE', 'Member since {{date}}', { date: longDate(since) })}</div>}
                    </div>

                    <div className="pf-card pf-health">
                        <div className="pf-health-head">
                            <span>{t('PF_ACCOUNT_SECURITY', 'Account security')}</span>
                            <b className={pct === 100 ? 'ok' : ''}>{pct}%</b>
                        </div>
                        <LinearProgress variant="determinate" value={pct} color={pct === 100 ? 'success' : 'primary'} className="pf-health-bar" />
                        <ul className="pf-checks">
                            {checks.map((c) => (
                                <li key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? <LuCircleCheck /> : <LuCircle />}{c.label}</li>
                            ))}
                        </ul>
                    </div>
                </aside>

                {/* ================= sections ================= */}
                <div className="pf-main">
                    <Section
                        icon={<LuUserRound />}
                        title={t('PF_PERSONAL', 'Personal information')}
                        desc={t('PF_PERSONAL_DESC', 'Your name as it appears across the app.')}
                        action={!editing && <Button size="small" variant="outlined" startIcon={<LuPencil size={15} />} onClick={startEdit} className="pf-edit-btn">{t('EDIT', 'Edit')}</Button>}
                    >
                        {editing ? (
                            <div className="pf-form">
                                <TextField label={t('FIRST_NAME')} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} size="small" fullWidth autoFocus slotProps={{
                                    htmlInput: { maxLength: 50 }
                                }} />
                                <TextField label={t('LAST_NAME')} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} size="small" fullWidth slotProps={{
                                    htmlInput: { maxLength: 50 }
                                }} />
                                <TextField label={t('DATE_OF_BIRTH')} type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} size="small" fullWidth
                                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: maxDob, min: '1906-01-01' } }} className="pf-form-wide" />
                                {formError && <Alert severity="error" sx={{ py: 0 }} className="pf-form-wide">{formError}</Alert>}
                                <Stack direction="row" spacing={1} className="pf-form-wide" sx={{
                                    justifyContent: "flex-end"
                                }}>
                                    <Button onClick={() => setEditing(false)} disabled={saving}>{t('CANCEL', 'Cancel')}</Button>
                                    <Button variant="contained" onClick={save} disabled={saving}>{saving ? <CircularProgress size={18} color="inherit" /> : t('SAVE', 'Save')}</Button>
                                </Stack>
                            </div>
                        ) : (
                            <div className="pf-fields">
                                <Field icon={<LuUser />} label={t('FIRST_NAME')} value={user.firstName} />
                                <Field icon={<LuUser />} label={t('LAST_NAME')} value={user.lastName} />
                                <Field icon={<LuCake />} label={t('DATE_OF_BIRTH')} value={longDate(dob)} />
                                {staff && <Field icon={<LuShieldCheck />} label={t('ROLES')} value={roles.map((r) => t(`ROLE_${r}`, r)).join(', ')} />}
                            </div>
                        )}
                    </Section>

                    <Section icon={<LuMail />} title={t('PF_CONTACT', 'Contact')} desc={t('PF_CONTACT_DESC', 'Used to sign in and to send you codes and security alerts.')}>
                        <div className="pf-fields">
                            <Field icon={<LuMail />} label={t('EMAIL')} value={email ? <span className="ltr">{email}</span> : null} wide>
                                {contact && (
                                    <div className="pf-actions">
                                        {email && <Status ok={contact.emailVerified} t={t} />}
                                        {email && !contact.emailVerified && <Button size="small" onClick={() => setContactDialog({ kind: 'Verify', verifyVia: 'Email' })}>{t('VERIFY', 'Verify')}</Button>}
                                        <Button size="small" onClick={() => setContactDialog({ kind: 'Email' })}>{email ? t('CHANGE', 'Change') : t('CC_ADD_EMAIL', 'Add e-mail')}</Button>
                                    </div>
                                )}
                            </Field>
                            <Field icon={<LuPhone />} label={t('PHONE_NUMBER')} value={phone ? <span className="ltr">{phone}</span> : null} wide>
                                {contact && (
                                    <div className="pf-actions">
                                        {phone && <Status ok={contact.phoneVerified} t={t} />}
                                        {phone && !contact.phoneVerified && <Button size="small" onClick={() => setContactDialog({ kind: 'Verify', verifyVia: 'Phone' })}>{t('VERIFY', 'Verify')}</Button>}
                                        <Button size="small" onClick={() => setContactDialog({ kind: 'Phone' })}>{phone ? t('CHANGE', 'Change') : t('ADD', 'Add')}</Button>
                                    </div>
                                )}
                            </Field>
                        </div>
                        {contact?.pending && (
                            <Alert severity="info" sx={{ mt: 1.5 }}>{t('PF_PENDING', 'A change to {{value}} takes effect on {{time}}.', { value: contact.pending.value, time: contact.pending.appliesAt })}</Alert>
                        )}
                    </Section>

                    <Section icon={<LuKeyRound />} title={t('PF_SECURITY', 'Sign-in & security')} desc={t('PF_SECURITY_DESC', 'Keep your account safe. Changing your password signs out your other devices.')}>
                        {pendingPw && (
                            <Alert severity="warning" sx={{ mb: 1.5 }}
                                action={<Button color="inherit" size="small" onClick={cancelPendingPw} disabled={cancellingPw} sx={{ textTransform: 'none', whiteSpace: 'nowrap' }}>
                                    {cancellingPw ? <CircularProgress size={16} color="inherit" /> : t('CANCEL', 'Cancel')}
                                </Button>}>
                                {pendingPw.requestedHere
                                    ? t('PW_PENDING_HERE', 'Your new password takes effect on {{time}} (this sign-in is new, so it waits for your security).', { time: pendingPw.appliesAt })
                                    : t('PW_PENDING_OTHER', 'A password change asked for on {{device}} takes effect on {{time}}. Not you? Cancel it.', { device: pendingPw.deviceName || '?', time: pendingPw.appliesAt })}
                            </Alert>
                        )}
                        <div className="pf-row">
                            <span className="pf-field-icon"><LuLock /></span>
                            <div className="pf-field-main">
                                <span className="pf-field-label">{t('PASSWORD')}</span>
                                <span className="pf-field-value">••••••••</span>
                            </div>
                            <div className="pf-row-actions">
                                <Button variant="contained" size="small" startIcon={<LuLock size={15} />} onClick={() => setChangeOpen(true)}>{t('CHANGE_PASSWORD')}</Button>
                                <Button size="small" onClick={() => setForgotOpen(true)}>{t('FORGOT_PASSWORD')}</Button>
                            </div>
                        </div>
                    </Section>

                    <Section id="sessions" icon={<LuMonitorSmartphone />} title={t('DS_TITLE', 'Devices & sessions')}
                        desc={t('DS_DESC', 'Where your account is signed in right now.')}>
                        <DevicesSessions />
                    </Section>
                </div>
            </div>

            <ChangePasswordDialog open={changeOpen} onClose={() => setChangeOpen(false)} onChanged={loadPendingPw} />
            <ContactChangeDialog
                open={!!contactDialog}
                kind={contactDialog?.kind}
                verifyVia={contactDialog?.verifyVia}
                options={contact}
                onClose={() => setContactDialog(null)}
                onDone={() => { loadContact(); refreshUser?.(); }}
            />
            <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} email={contact?.email || user.email} phone={phone} />
        </Box>
    );
}
