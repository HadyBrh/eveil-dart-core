import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { PostAction } from '../../Services/ApiService';
import { decryptData, encryptData } from '../../Utilities/CryptoUtility';
import useCountdown from '../../Utilities/useCountdown';
import { deviceContext, inputClass, primaryButton } from '../lib/auth';
import { useT } from '../lib/i18n';

// Small pieces shared by the shop's Sign in and Create account pages.


export function Field({ id, label, error, children }) {
    return (
        <div className="tw:flex tw:flex-col tw:gap-1">
            <label htmlFor={id} className="tw:text-sm tw:font-medium">{label}</label>
            {children}
            {error && <p className="tw:text-sm tw:text-red-700">{error}</p>}
        </div>
    );
}

export function PasswordInput({ id, value, onChange, autoComplete }) {
    const [show, setShow] = useState(false);
    const { t } = useT();
    return (
        <div className="tw:relative">
            <input id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} className={`${inputClass} tw:pe-10`} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t('Hide password') : t('Show password')} className="tw:absolute tw:end-3 tw:top-1/2 tw:-translate-y-1/2 tw:text-foreground/50 tw:hover:text-accent">
                {show ? <EyeOff className="tw:h-4 tw:w-4" /> : <Eye className="tw:h-4 tw:w-4" />}
            </button>
        </div>
    );
}

export const ErrorBox = ({ children }) => (children
    ? <p className="tw:rounded-md tw:bg-red-50 tw:px-3 tw:py-2 tw:text-sm tw:text-red-700">{children}</p>
    : null);

/*
  "Enter the code we sent you" — shown when the server answers a sign-in / sign-up with
  needEmailConfirmation / needPhoneConfirmation (verification or two-step sign-in).
  pending = { id, needEmail, needPhone, twoFactorChannel, rememberMe }
*/
export function VerifyCodeStep({ pending, onVerified }) {
    const { t } = useT();
    const [emailCode, setEmailCode] = useState('');
    const [phoneCode, setPhoneCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [emailLeft, startEmail] = useCountdown(60);
    const [phoneLeft, startPhone] = useCountdown(60);

    const resend = async (email) => {
        setError(null);
        const result = await PostAction('/api/account/resend-verification-code', {
            Data1: encryptData({ userId: pending.id, resendEmail: email, resendPhone: !email }),
        });
        const start = email ? startEmail : startPhone;
        if (!result.success) {
            if (result.data?.retryAfterSeconds) start(result.data.retryAfterSeconds);
            setError(t(result.error));
            return;
        }
        let after = 60;
        try { after = decryptData(result.data)?.resendAfterSeconds ?? 60; } catch { /* keep 60 */ }
        start(after);
    };

    const verify = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const result = await PostAction('/api/account/verify', {
            Data1: encryptData({
                userId: pending.id,
                emailCode: pending.needEmail ? emailCode.trim() : null,
                phoneCode: pending.needPhone ? phoneCode.trim() : null,
                twoFactorChannel: pending.twoFactorChannel || null,
                rememberMe: pending.rememberMe !== false,
                context: deviceContext(),
            }),
        });
        if (!result.success) { setError(t(result.error)); setLoading(false); return; }
        const data = decryptData(result.data);
        if (!data?.authenticated) { setError(t(data?.error || 'That code is not right.')); setLoading(false); return; }
        await onVerified();
    };

    const codeInput = (id, value, set) => (
        <input id={id} inputMode="numeric" autoComplete="one-time-code" value={value} onChange={(e) => set(e.target.value)} dir="ltr" className={`${inputClass} tw:tracking-[0.4em]`} />
    );

    return (
        <form onSubmit={verify} className="tw:flex tw:flex-col tw:gap-5">
            <p className="tw:text-sm tw:text-foreground/70">{t("We sent you a code to confirm it's you. Enter it below.")}</p>
            {pending.needEmail && (
                <Field id="emailCode" label={t('Code from your e-mail')}>
                    {codeInput('emailCode', emailCode, setEmailCode)}
                    <button type="button" disabled={emailLeft > 0} onClick={() => resend(true)} className="tw:self-start tw:text-sm tw:text-accent tw:hover:underline tw:disabled:text-foreground/40 tw:disabled:no-underline">
                        {emailLeft > 0 ? t('Send again in {n}s', { n: emailLeft }) : t('Send the code again')}
                    </button>
                </Field>
            )}
            {pending.needPhone && (
                <Field id="phoneCode" label={t('Code from your text messages')}>
                    {codeInput('phoneCode', phoneCode, setPhoneCode)}
                    <button type="button" disabled={phoneLeft > 0} onClick={() => resend(false)} className="tw:self-start tw:text-sm tw:text-accent tw:hover:underline tw:disabled:text-foreground/40 tw:disabled:no-underline">
                        {phoneLeft > 0 ? t('Send again in {n}s', { n: phoneLeft }) : t('Send the code again')}
                    </button>
                </Field>
            )}
            <ErrorBox>{error}</ErrorBox>
            <button type="submit" disabled={loading || (pending.needEmail && !emailCode.trim()) || (pending.needPhone && !phoneCode.trim())} className={primaryButton}>
                {loading ? t('Checking…') : t('Continue')}
            </button>
        </form>
    );
}
