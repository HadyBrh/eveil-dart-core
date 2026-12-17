import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { useUser } from '../../Context/UserContext';
import { fieldErrorsOf } from '../../Services/ApiService';
import { decryptData, encryptData } from '../../Utilities/CryptoUtility';
import { ErrorBox, Field, PasswordInput, VerifyCodeStep } from '../components/AuthBits';
import { deviceContext, inputClass, nextFromUrl, pendingFrom, primaryButton } from '../lib/auth';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

// /account/signup — customers create their account here. Always a Customer (the server decides).
export default function ShopSignupPage({ onLoginSuccess }) {
    const { t } = useT();
    useTitle(t('Create an account'));
    const navigate = useNavigate();
    const { user, loadingUser } = useUser();
    const next = nextFromUrl();

    const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', confirmPassword: '' });
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [pending, setPending] = useState(null);
    const [done, setDone] = useState(false);

    const finish = async () => {
        setDone(true);
        await onLoginSuccess?.();
        navigate(next, { replace: true });
    };

    if (!done && !loadingUser && user) return <Navigate to={next} replace />;

    const set = (key) => (e) => {
        const value = e.target.value;
        setForm((f) => ({ ...f, [key]: value }));
        setErrors((er) => ({ ...er, [key]: undefined }));
    };

    const submit = async (e) => {
        e.preventDefault();
        // Phone numbers without a + are read as Lebanese.
        const phone = parsePhoneNumberFromString(form.phone.trim(), 'LB');
        const problems = {};
        if (!form.firstName.trim()) problems.firstName = t('First name is required.');
        if (!/\S+@\S+\.\S+/.test(form.email.trim())) problems.email = t('Enter a valid e-mail address.');
        if (!phone?.isValid()) problems.phone = t('Enter a valid phone number, e.g. 70 123 456.');
        if (form.password.length < 6) problems.password = t('Use at least 6 characters.');
        if (form.confirmPassword !== form.password) problems.confirmPassword = t("The passwords don't match.");
        setErrors(problems);
        if (Object.keys(problems).length) return;

        setLoading(true);
        setError(null);
        try {
            const res = await axios.post('/api/account/Register', {
                Data1: encryptData({
                    firstName: form.firstName.trim(),
                    lastName: form.lastName.trim(),
                    email: form.email.trim(),
                    password: form.password,
                    phoneNumber: phone.formatNational(),
                    phoneNumberWithCode: phone.formatInternational(),
                    phoneNumberCode: phone.countryCallingCode,
                    countryCode: phone.country,
                    fromShop: true,
                    context: deviceContext(),
                }),
            });
            const data = decryptData(res.data);
            const waiting = pendingFrom(data, true);
            if (waiting) { setPending(waiting); setLoading(false); return; }
            await finish();
        } catch (err) {
            const fe = fieldErrorsOf(err?.response?.data, { phoneNumber: 'phone', phoneNumberWithCode: 'phone' });
            if (fe) setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, t(v)])));
            setError(fe ? null : t(err?.response?.data?.message || (err?.response ? 'Something went wrong. Please try again.' : "Couldn't reach the server. Please try again.")));
            setLoading(false);
        }
    };

    const loginLink = `/account/login${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`;

    return (
        <div className="tw:mx-auto tw:max-w-md tw:px-6 tw:py-14">
            <h1 className="tw:text-center tw:font-serif tw:text-3xl tw:text-foreground">{t('Create an account')}</h1>
            <p className="tw:mt-2 tw:text-center tw:text-foreground/70">{t('Order faster and follow your orders.')}</p>

            <div className="tw:mt-8">
                {pending ? (
                    <VerifyCodeStep pending={pending} onVerified={finish} />
                ) : (
                    <form onSubmit={submit} noValidate className="tw:flex tw:flex-col tw:gap-5">
                        <div className="tw:grid tw:gap-5 tw:sm:grid-cols-2">
                            <Field id="firstName" label={t('First name')} error={errors.firstName}>
                                <input id="firstName" autoComplete="given-name" maxLength={50} value={form.firstName} onChange={set('firstName')} className={inputClass} />
                            </Field>
                            <Field id="lastName" label={t('Last name')} error={errors.lastName}>
                                <input id="lastName" autoComplete="family-name" maxLength={50} value={form.lastName} onChange={set('lastName')} className={inputClass} />
                            </Field>
                        </div>
                        <Field id="email" label={t('E-mail')} error={errors.email}>
                            <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} dir="ltr" className={`${inputClass} tw:text-start`} />
                        </Field>
                        <Field id="phone" label={t('Phone number')} error={errors.phone}>
                            <input id="phone" type="tel" autoComplete="tel" placeholder="70 123 456" value={form.phone} onChange={set('phone')} dir="ltr" className={`${inputClass} tw:text-start`} />
                        </Field>
                        <Field id="password" label={t('Password')} error={errors.password}>
                            <PasswordInput id="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
                        </Field>
                        <Field id="confirmPassword" label={t('Confirm password')} error={errors.confirmPassword}>
                            <PasswordInput id="confirmPassword" value={form.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" />
                        </Field>
                        <ErrorBox>{error}</ErrorBox>
                        <button type="submit" disabled={loading} className={primaryButton}>
                            {loading ? t('Creating your account…') : t('Create account')}
                        </button>
                    </form>
                )}
            </div>

            {!pending && (
                <p className="tw:mt-8 tw:text-center tw:text-sm tw:text-foreground/70">
                    {t('Already have an account?')} <Link to={loginLink} className="tw:font-medium tw:text-accent tw:hover:underline">{t('Sign in')}</Link>
                </p>
            )}
        </div>
    );
}
