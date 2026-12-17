import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CircleAlert } from 'lucide-react';
import { useUser } from '../../Context/UserContext';
import { GetAction, PostAction } from '../../Services/ApiService';
import { parseSiteDate, siteTodayIso } from '../../Components/ui/cells';
// HyveApp's own security dialogs (codes, undo links, step-up checks) — reused as they are.
import ChangePasswordDialog from '../../Components/ChangePasswordDialog';
import ForgotPasswordModal from '../../Components/ForgotPasswordModal';
import ContactChangeDialog from '../../Components/ContactChangeDialog';
import DevicesSessions from '../../Components/DevicesSessions';
import LoadingIndicator from '../components/LoadingIndicator';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

const inputClass = 'tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:outline-none tw:focus:border-accent';
const linkButton = 'tw:text-sm tw:font-medium tw:text-accent tw:hover:underline';

// Date of birth "0001-01-01" (never set) → empty
const realDate = (v) => {
    const d = parseSiteDate(v);
    return d && d.getFullYear() > 1900 ? d : null;
};
const isoOf = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '');
const longDate = (d, isAr) => (d ? d.toLocaleDateString(isAr ? 'ar-LB' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null);

function Card({ title, desc, children }) {
    return (
        <section className="tw:rounded-lg tw:border tw:border-accent-muted/40 tw:bg-surface tw:p-6">
            <h2 className="tw:font-serif tw:text-lg tw:text-foreground">{title}</h2>
            {desc && <p className="tw:mt-1 tw:text-sm tw:text-foreground/60">{desc}</p>}
            <div className="tw:mt-4">{children}</div>
        </section>
    );
}

function Row({ label, value, children }) {
    return (
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:border-t tw:border-accent-muted/30 tw:py-3 tw:first:border-t-0 tw:first:pt-0">
            <div>
                <p className="tw:text-xs tw:font-medium tw:text-foreground/50">{label}</p>
                <p className="tw:text-foreground" dir="auto">{value || <span className="tw:text-foreground/40">—</span>}</p>
            </div>
            {children && <div className="tw:flex tw:items-center tw:gap-3">{children}</div>}
        </div>
    );
}

function Verified({ ok }) {
    const { t } = useT();
    return ok
        ? <span className="tw:flex tw:items-center tw:gap-1 tw:text-xs tw:text-green-700"><BadgeCheck className="tw:h-3.5 tw:w-3.5" />{t('Verified')}</span>
        : <span className="tw:flex tw:items-center tw:gap-1 tw:text-xs tw:text-amber-700"><CircleAlert className="tw:h-3.5 tw:w-3.5" />{t('Not verified')}</span>;
}

// /account/details — the shop-styled version of HyveApp's profile page.
export default function AccountDetailsPage() {
    const { t } = useT();
    useTitle(t('My details'));
    const { user, loadingUser } = useUser();

    if (loadingUser) return <LoadingIndicator />;
    if (!user) return <Navigate to={`/account/login?next=${encodeURIComponent('/account/details')}`} replace />;
    return <Details user={user} />;
}

function Details({ user }) {
    const { refreshUser } = useUser();
    const { t, isAr } = useT();

    // e-mail / phone + whether they're verified
    const [contact, setContact] = useState(null);
    const loadContact = useCallback(async () => {
        const res = await GetAction('/api/ContactChange/Options');
        if (res) setContact(res);
    }, []);
    useEffect(() => {
        let alive = true;
        GetAction('/api/ContactChange/Options').then((res) => { if (alive && res) setContact(res); });
        return () => { alive = false; };
    }, []);

    const [contactDialog, setContactDialog] = useState(null);      // { kind, verifyVia }
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [forgotOpen, setForgotOpen] = useState(false);

    // personal info (edited in place)
    const dob = realDate(user.dateOfBirth);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({ firstName: '', lastName: '', dateOfBirth: '' });
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState(null);
    const [saved, setSaved] = useState(false);

    const startEdit = () => {
        setForm({ firstName: user.firstName || '', lastName: user.lastName || '', dateOfBirth: isoOf(dob) });
        setFormError(null);
        setSaved(false);
        setEditing(true);
    };

    const save = async (e) => {
        e.preventDefault();
        if (!form.firstName.trim() || !form.lastName.trim()) { setFormError(t('First and last name are required.')); return; }
        setSaving(true);
        setFormError(null);
        const res = await PostAction('/api/MyAccount/UpdateProfile', {
            firstName: form.firstName.trim(), lastName: form.lastName.trim(), dateOfBirth: form.dateOfBirth || null,
        });
        setSaving(false);
        if (!res?.success) {
            setFormError(t((typeof res?.error === 'string' ? res.error : res?.error?.message) || 'Something went wrong. Please try again.'));
            return;
        }
        setEditing(false);
        setSaved(true);
        await refreshUser?.();
    };

    // latest allowed birth date: 13 years ago (same rule as the server)
    const maxDob = (() => { const d = siteTodayIso().split('-').map(Number); return `${d[0] - 13}-${String(d[1]).padStart(2, '0')}-${String(d[2]).padStart(2, '0')}`; })();

    const email = contact ? contact.email : user.email;
    const phone = (contact && contact.phone) || user.phoneNumberWithCode || user.phoneNumber;

    return (
        <div className="tw:mx-auto tw:max-w-2xl tw:px-6 tw:py-10">
            <Link to="/account" className="tw:flex tw:w-fit tw:items-center tw:gap-1 tw:text-sm tw:text-foreground/60 tw:hover:text-accent">
                <ArrowLeft className="tw:h-4 tw:w-4 tw:rtl:rotate-180" /> {t('My account')}
            </Link>
            <h1 className="tw:mt-3 tw:font-serif tw:text-3xl tw:text-foreground">{t('My details')}</h1>

            <div className="tw:mt-8 tw:flex tw:flex-col tw:gap-6">
                <Card title={t('Personal information')} desc={t('Your name is used on your orders.')}>
                    {editing ? (
                        <form onSubmit={save} className="tw:grid tw:gap-4 tw:sm:grid-cols-2">
                            <div className="tw:flex tw:flex-col tw:gap-1">
                                <label htmlFor="firstName" className="tw:text-sm tw:font-medium">{t('First name')}</label>
                                <input id="firstName" autoFocus maxLength={50} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={inputClass} />
                            </div>
                            <div className="tw:flex tw:flex-col tw:gap-1">
                                <label htmlFor="lastName" className="tw:text-sm tw:font-medium">{t('Last name')}</label>
                                <input id="lastName" maxLength={50} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={inputClass} />
                            </div>
                            <div className="tw:flex tw:flex-col tw:gap-1 tw:sm:col-span-2">
                                <label htmlFor="dateOfBirth" className="tw:text-sm tw:font-medium">{t('Date of birth (optional)')}</label>
                                <input id="dateOfBirth" type="date" min="1906-01-01" max={maxDob} value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className={inputClass} />
                            </div>
                            {formError && <p className="tw:rounded-md tw:bg-red-50 tw:px-3 tw:py-2 tw:text-sm tw:text-red-700 tw:sm:col-span-2">{formError}</p>}
                            <div className="tw:flex tw:justify-end tw:gap-3 tw:sm:col-span-2">
                                <button type="button" onClick={() => setEditing(false)} disabled={saving} className="tw:rounded-full tw:px-5 tw:py-2 tw:text-sm tw:text-foreground/70 tw:hover:text-foreground">{t('Cancel')}</button>
                                <button type="submit" disabled={saving} className="tw:rounded-full tw:bg-accent tw:px-6 tw:py-2 tw:text-sm tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90 tw:active:scale-95 tw:disabled:opacity-50">
                                    {saving ? t('Saving…') : t('Save')}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <>
                            <Row label={t('Name')} value={[user.firstName, user.lastName].filter(Boolean).join(' ') || user.fullName}>
                                <button type="button" onClick={startEdit} className={linkButton}>{t('Edit')}</button>
                            </Row>
                            <Row label={t('Date of birth')} value={longDate(dob, isAr)} />
                            {saved && <p className="tw:mt-2 tw:text-sm tw:text-green-700">{t('Your details were updated.')}</p>}
                        </>
                    )}
                </Card>

                <Card title={t('Contact')} desc={t('Used to sign in, and to send you order updates and security codes.')}>
                    <Row label={t('E-mail')} value={email}>
                        {contact && email && <Verified ok={contact.emailVerified} />}
                        {contact && email && !contact.emailVerified && (
                            <button type="button" onClick={() => setContactDialog({ kind: 'Verify', verifyVia: 'Email' })} className={linkButton}>{t('Verify')}</button>
                        )}
                        {contact && <button type="button" onClick={() => setContactDialog({ kind: 'Email' })} className={linkButton}>{email ? t('Change') : t('Add')}</button>}
                    </Row>
                    <Row label={t('Phone')} value={phone}>
                        {contact && phone && <Verified ok={contact.phoneVerified} />}
                        {contact && phone && !contact.phoneVerified && (
                            <button type="button" onClick={() => setContactDialog({ kind: 'Verify', verifyVia: 'Phone' })} className={linkButton}>{t('Verify')}</button>
                        )}
                        {contact && <button type="button" onClick={() => setContactDialog({ kind: 'Phone' })} className={linkButton}>{phone ? t('Change') : t('Add')}</button>}
                    </Row>
                    {contact?.pending && (
                        <p className="tw:mt-2 tw:rounded-md tw:bg-accent-muted/20 tw:px-3 tw:py-2 tw:text-sm tw:text-foreground/70">
                            {t('A change to {value} takes effect on {date}.', { value: contact.pending.value, date: contact.pending.appliesAt })}
                        </p>
                    )}
                </Card>

                <Card title={t('Password')} desc={t('Changing your password signs you out on your other devices.')}>
                    <Row label={t('Password')} value="••••••••">
                        <button type="button" onClick={() => setPasswordOpen(true)} className={linkButton}>{t('Change')}</button>
                        <button type="button" onClick={() => setForgotOpen(true)} className="tw:text-sm tw:text-foreground/60 tw:hover:text-accent">{t('Forgot it?')}</button>
                    </Row>
                </Card>

                <Card title={t('Devices')} desc={t('Where your account is signed in right now.')}>
                    <DevicesSessions />
                </Card>
            </div>

            <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
            <ContactChangeDialog
                open={!!contactDialog}
                kind={contactDialog?.kind}
                verifyVia={contactDialog?.verifyVia}
                options={contact}
                onClose={() => setContactDialog(null)}
                onDone={() => { loadContact(); refreshUser?.(); }}
            />
            <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} email={email} phone={phone} />
        </div>
    );
}
