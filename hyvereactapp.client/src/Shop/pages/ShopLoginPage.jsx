import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { useUser } from '../../Context/UserContext';
import { decryptData, encryptData } from '../../Utilities/CryptoUtility';
import ForgotPasswordModal from '../../Components/ForgotPasswordModal';
import { ErrorBox, Field, PasswordInput, VerifyCodeStep } from '../components/AuthBits';
import { deviceContext, inputClass, nextFromUrl, pendingFrom, primaryButton } from '../lib/auth';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

// "70 123 456" → "+96170123456" (Lebanon by default); an e-mail is sent as typed.
const toIdentifier = (raw) => {
    const v = raw.trim();
    if (v.includes('@')) return v;
    const phone = parsePhoneNumberFromString(v, 'LB');
    return phone?.isValid() ? phone.number : v;
};

// /account/login — the shop's own sign-in page (the dashboard keeps /login).
export default function ShopLoginPage({ onLoginSuccess }) {
    const { t } = useT();
    useTitle(t('Sign in'));
    const navigate = useNavigate();
    const { user, loadingUser } = useUser();
    const next = nextFromUrl();

    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [pending, setPending] = useState(null);      // waiting for a code
    const [forgotOpen, setForgotOpen] = useState(false);
    const [done, setDone] = useState(false);

    const finish = async () => {
        setDone(true);
        await onLoginSuccess?.();
        navigate(next, { replace: true });
    };

    // Already signed in → straight on.
    if (!done && !loadingUser && user) return <Navigate to={next} replace />;

    const submit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const res = await axios.post('/api/account/login', {
                Data1: encryptData({ identifier: toIdentifier(identifier), password, rememberMe, context: deviceContext() }),
            });
            const data = decryptData(res.data);
            const waiting = pendingFrom(data, rememberMe);
            if (waiting) { setPending(waiting); setLoading(false); return; }
            await finish();
        } catch (err) {
            setError(t(err?.response?.data?.message || (err?.response ? 'Wrong e-mail / phone or password.' : "Couldn't reach the server. Please try again.")));
            setLoading(false);
        }
    };

    const signupLink = `/account/signup${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`;

    return (
        <div className="tw:mx-auto tw:max-w-sm tw:px-6 tw:py-14">
            <h1 className="tw:text-center tw:font-serif tw:text-3xl tw:text-foreground">{t('Sign in')}</h1>
            <p className="tw:mt-2 tw:text-center tw:text-foreground/70">{t("Welcome back to Eveil d'Art.")}</p>

            <div className="tw:mt-8">
                {pending ? (
                    <VerifyCodeStep pending={pending} onVerified={finish} />
                ) : (
                    <form onSubmit={submit} className="tw:flex tw:flex-col tw:gap-5">
                        <Field id="identifier" label={t('E-mail or phone')}>
                            <input id="identifier" required autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} dir="auto" className={inputClass} />
                        </Field>
                        <Field id="password" label={t('Password')}>
                            <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
                        </Field>
                        <div className="tw:flex tw:items-center tw:justify-between tw:text-sm">
                            <label className="tw:flex tw:items-center tw:gap-2 tw:text-foreground/70">
                                <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                                {t('Keep me signed in')}
                            </label>
                            <button type="button" onClick={() => setForgotOpen(true)} className="tw:text-accent tw:hover:underline">{t('Forgot password?')}</button>
                        </div>
                        <ErrorBox>{error}</ErrorBox>
                        <button type="submit" disabled={loading || !identifier.trim() || !password} className={primaryButton}>
                            {loading ? t('Signing in…') : t('Sign in')}
                        </button>
                    </form>
                )}
            </div>

            {!pending && (
                <p className="tw:mt-8 tw:text-center tw:text-sm tw:text-foreground/70">
                    {t('New here?')} <Link to={signupLink} className="tw:font-medium tw:text-accent tw:hover:underline">{t('Create an account')}</Link>
                </p>
            )}

            <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} email={identifier.includes('@') ? identifier.trim() : undefined} />
        </div>
    );
}
