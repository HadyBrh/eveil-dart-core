import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Box, Button, CircularProgress, Skeleton, Slider, Switch, TextField, Typography,
} from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import { isValidPhoneNumber } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import {
    Store as LuStore, ShieldCheck as LuShieldCheck, KeyRound as LuKeyRound, UserPlus as LuUserPlus,
    Smartphone as LuSmartphone, MapPin as LuMapPin, Image as LuImage, Upload as LuUpload, RotateCcw as LuRotateCcw,
    Save as LuSave, CircleAlert as LuCircleAlert, Timer as LuTimer, ShieldAlert as LuShieldAlert } from 'lucide-react';
import { GetPaged, PostAction } from '../../../Services/ApiService';
import { useSnackbar } from '../../../Components/SnackbarProvider';
import { useUser } from '../../../Context/UserContext';
import { SettingConfig } from './SettingConfig';
import './SettingsPage.css';
import PhoneField from '../../../Components/PhoneField';
import PhoneCountriesPicker from '../../../Components/PhoneCountriesPicker';
import { refreshPhoneCountries } from '../../../Hooks/usePhoneCountries';

/*
  Settings workspace (Shahin "ProSettings" pattern):
    • one page, sections in a sticky side menu (scroll-spy + change/error badges)
    • every setting is a row: label + help text on the left, control on the right
    • a dot marks rows you changed; a save bar appears only when something changed
    • Ctrl/⌘+S saves, the browser warns before leaving with unsaved changes
  Load / validate / save reuse SettingConfig so the server contract is unchanged.
*/

const ADDRESS_FIELDS = [
    ['FullName', 'FULL_NAME'], ['PhoneNumber', 'PHONE_NUMBER'], ['AlternateFullName', 'ALTERNATE_FULL_NAME'],
    ['AlternatePhoneNumber', 'ALTERNATE_PHONE_NUMBER'], ['Country', 'COUNTRY'], ['State', 'STATE'], ['City', 'CITY'],
    ['Area', 'AREA'], ['Street', 'STREET'], ['Building', 'BUILDING'], ['Floor', 'FLOOR'], ['Door', 'DOOR'],
    ['PostalCode', 'POSTAL_CODE'],
];
const LOGIN_FIELDS = ['allowEmailPasswordLogin', 'allowPhonePasswordLogin', 'allowEmailOtpLogin', 'allowPhoneOtpLogin'];

const SECTIONS = [
    { id: 'general', icon: <LuStore />, title: ['GENERAL', 'General'], desc: ['SET_GENERAL_DESC', 'Store identity and regional defaults'],
        fields: ['name', 'email', 'publicUrl', 'phoneCountries', 'phoneNumber', 'currencyId', 'timeZoneId', 'imageUrl'] },
    { id: 'security', icon: <LuShieldCheck />, title: ['SET_SECURITY', 'Sign-in & security'], desc: ['SET_SECURITY_DESC', 'Verification, two-factor sign-in and audit trail'],
        fields: ['isEmailVerificationRequired', 'isPhoneNumberVerificationRequired', 'twoFactorMode', 'passwordResetMode', 'enableAuditLog'] },
    { id: 'login', icon: <LuKeyRound />, title: ['LOGIN_METHODS', 'Login methods'], desc: ['LOGIN_METHODS_DESC', 'Choose how people can sign in. At least one method must stay on.'],
        fields: LOGIN_FIELDS },
    { id: 'lockout', icon: <LuShieldAlert />, title: ['SET_LOCKOUT', 'Failed sign-in protection'], desc: ['SET_LOCKOUT_DESC', 'Lock accounts and block networks after repeated failed sign-ins. 0 = rule off.'],
        fields: ['lockoutMaxFailedAttempts', 'lockoutMinutes', 'lockoutEscalate', 'maxWrongCodeAttempts', 'ipMaxFailedAttempts', 'ipWindowMinutes', 'ipBlockMinutes', 'notifyOnLockout'] },
    { id: 'codes', icon: <LuTimer />, title: ['SET_CODE_LIMITS', 'Verification code limits'], desc: ['SET_CODE_LIMITS_DESC', 'How many codes (sign-in, verification, password reset) can be requested before waiting. 0 = no limit.'],
        fields: ['codeLimitPer5Min', 'codeLimitPerHour', 'codeLimitPerDay', 'codeIpLimitPer5Min', 'codeIpLimitPerHour', 'codeIpLimitPerDay'] },
    { id: 'signup', icon: <LuUserPlus />, title: ['SET_SIGNUP', 'Registration'], desc: ['SET_SIGNUP_DESC', 'Whether new customers can create their own account'],
        fields: ['showDashboardSignup'] },
    { id: 'address', icon: <LuMapPin />, title: ['ADDRESS', 'Address form'], desc: ['SET_ADDRESS_DESC', 'Which fields users see and must fill when adding an address'],
        fields: [...ADDRESS_FIELDS.flatMap(([k]) => [`is${k}Visible`, `is${k}Required`]), 'googleAddressValidation'] },
    { id: 'mobile', icon: <LuSmartphone />, title: ['MOBILE_APP', 'Mobile app'], desc: ['SET_MOBILE_DESC', 'Store links, updates and media quality for the mobile app'],
        fields: ['androidAppLink', 'iOSAppLink', 'checkUpdateVersion', 'updateRequired', 'initializeFirebase', 'showSingupPage', 'imageQuality'], superOnly: true },
    { id: 'store', icon: <LuImage />, title: ['COMPANY_STORE', 'Company store'], desc: ['SET_STORE_DESC', 'Logo and background image sizes on the storefront'],
        fields: ['compnayLogoWidth', 'compnayLogoHeight', 'compnayBackgroundWidth', 'compnayBackgroundHeight'] },
];

// validateForm returns these keys; map them to the form field they belong to.
const ERROR_FIELD = { currency: 'currencyId', timezone: 'timeZoneId' };

const same = (a, b) => (a ?? '') === (b ?? '') || String(a ?? '') === String(b ?? '');

function Row({ label, help, changed, error, children, wide }) {
    return (
        <div className={`set-row${wide ? ' wide' : ''}${error ? ' has-error' : ''}`}>
            <div className="set-row-text">
                <div className="set-row-label">
                    {changed && <span className="set-dot" aria-hidden />}
                    {label}
                </div>
                {help && <div className="set-row-help">{help}</div>}
                {error && <div className="set-row-error"><LuCircleAlert />{error}</div>}
            </div>
            <div className="set-row-control">{children}</div>
        </div>
    );
}

export default function SettingPage() {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const { user } = useUser();
    const isSuper = !!user?.roles?.includes('SuperUser');

    const [aux, setAux] = useState({});
    const [original, setOriginal] = useState(null);
    const [form, setForm] = useState(null);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [active, setActive] = useState('general');
    const sectionRefs = useRef({});

    const sections = useMemo(() => SECTIONS.filter(s => !s.superOnly || isSuper), [isSuper]);

    const load = useCallback(async () => {
        const [formData, paged] = await Promise.all([
            SettingConfig.getFormData().catch(() => ({})),
            GetPaged(SettingConfig.apiEndpoints.getPaged, { pageNumber: 1, pageSize: 1 }),
        ]);
        setAux(formData || {});
        const item = paged?.items?.[0];
        const data = item ? SettingConfig.transformEditData(item, formData) : { ...SettingConfig.initialForm };
        setOriginal(data);
        setForm(data);
        setErrors({});
    }, []);

    useEffect(() => { load(); }, [load]);

    const set = (patch) => setForm(f => ({ ...f, ...patch }));
    const changed = (key) => form && original && !same(form[key], original[key]) && !(key === 'imageUrl' && !form.image);
    const changedKeys = useMemo(() => {
        if (!form || !original) return [];
        const keys = sections.flatMap(s => s.fields).filter(k => changed(k));
        if (form.image) keys.push('imageUrl');
        return [...new Set(keys)];
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form, original, sections]);
    const dirty = changedKeys.length > 0;

    const fieldError = (key) => {
        const errKey = Object.keys(ERROR_FIELD).find(k => ERROR_FIELD[k] === key) || key;
        return errors[errKey] || null;
    };
    const sectionErrorCount = (s) => s.fields.filter(f => fieldError(f)).length + (s.id === 'login' && errors.login ? 1 : 0);
    const sectionChangeCount = (s) => s.fields.filter(f => changedKeys.includes(f)).length;

    const save = useCallback(async () => {
        if (!form || saving) return;
        const errs = SettingConfig.validateForm(form, aux, t) || {};
        if (!LOGIN_FIELDS.some(k => form[k])) errs.login = t('ERR_ONE_LOGIN_METHOD', 'Keep at least one login method enabled.');
        setErrors(errs);
        if (Object.keys(errs).length) {
            showMessage(t('FIX_FORM_ERRORS', 'Please fix the highlighted fields.'), 'warning');
            const first = sections.find(s => sectionErrorCount({ ...s }) > 0 || (s.id === 'login' && errs.login));
            if (first) sectionRefs.current[first.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }
        setSaving(true);
        const res = await PostAction(SettingConfig.apiEndpoints.update, SettingConfig.transformSubmitData(form));
        setSaving(false);
        if (!res.success) {
            // problems the server found → under their fields (and open that section)
            if (res.fieldErrors) {
                setErrors(prev => ({ ...prev, ...res.fieldErrors }));
                const first = sections.find(s => s.fields.some(f => res.fieldErrors[f]));
                if (first) sectionRefs.current[first.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            showMessage(res.error, res.fieldErrors ? 'warning' : 'error');
            return;
        }
        showMessage(t('SETTINGS_SAVED', 'Settings saved.'), 'success');
        refreshPhoneCountries(); // every phone field in the app follows the new list
        await load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form, aux, saving, sections, t]);

    const discard = () => { setForm(original); setErrors({}); };

    // Ctrl/⌘+S saves; warn before closing the tab with unsaved changes.
    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (dirty) save(); }
        };
        const onUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
        window.addEventListener('keydown', onKey);
        window.addEventListener('beforeunload', onUnload);
        return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onUnload); };
    }, [dirty, save]);

    // Scroll-spy: highlight the section currently in view.
    useEffect(() => {
        if (!form) return undefined;
        const root = document.querySelector('.shell-content');
        const obs = new IntersectionObserver((entries) => {
            const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
            if (visible[0]) setActive(visible[0].target.dataset.section);
        }, { root, rootMargin: '-15% 0px -70% 0px' });
        Object.values(sectionRefs.current).forEach(el => el && obs.observe(el));
        return () => obs.disconnect();
    }, [form, sections]);

    if (!form) {
        return (
            <Box className="set-page">
                <Skeleton width={220} height={34} />
                <Box className="set-layout"><Skeleton variant="rounded" height={260} /><Skeleton variant="rounded" height={520} /></Box>
            </Box>
        );
    }

    // Whole-number setting (0 = rule off).

    const num = (key, label, unit) => (

        <TextField

            size="small"

            type="number"

            label={<>{changed(key) && <span className="set-dot" aria-hidden />}{label}</>}

            value={form[key] ?? ''}

            onChange={(e) => set({ [key]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}

            slotProps={{ htmlInput: { min: 0, max: 100000 }, input: { endAdornment: <span className="set-unit">{unit}</span> } }}

        />

    );

    const toggle = (key, extra) => (
        <Switch checked={!!form[key]} onChange={() => set({ [key]: !form[key], ...(extra ? extra(!form[key]) : {}) })} />
    );

    const onLogo = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => set({ imageUrl: reader.result, image: file });
        reader.readAsDataURL(file);
    };

    const currencies = aux.Currencies || [];
    const timeZones = aux.TimeZones || [];
    const twoFactorModes = aux.TwoFactorModes || [];
    const passwordResetModes = aux.PasswordResetModes || [];

    const body = {
        general: (
            <>
                <Row label={t('SET_LOGO', 'Logo')} help={t('SET_LOGO_HELP', 'Shown in e-mails and across the app. PNG or SVG with a transparent background works best.')} changed={!!form.image}>
                    <div className="set-logo">
                        <div className="set-logo-preview" style={form.imageUrl ? { backgroundImage: `url(${form.imageUrl})` } : undefined}>
                            {!form.imageUrl && <LuImage />}
                        </div>
                        <Button component="label" variant="outlined" color="inherit" startIcon={<LuUpload />}>
                            {t('UPLOAD', 'Upload')}
                            <input hidden type="file" accept="image/*" onChange={onLogo} />
                        </Button>
                    </div>
                </Row>
                <Row label={t('NAME')} help={t('SET_NAME_HELP', 'Your store name as customers see it.')} changed={changed('name')} error={fieldError('name')}>
                    <TextField fullWidth size="small" value={form.name || ''} onChange={(e) => set({ name: e.target.value })} error={!!fieldError('name')} />
                </Row>
                <Row label={t('SET_PUBLIC_URL', 'Website address')} help={t('SET_PUBLIC_URL_HELP', 'Public address of this app. E-mails and text messages include a link to it.')} changed={changed('publicUrl')}>
                    <TextField fullWidth size="small" placeholder="https://www.your-shop.com" value={form.publicUrl || ''}
                        onChange={(e) => set({ publicUrl: e.target.value.trim() })} slotProps={{ htmlInput: { dir: 'ltr' } }} />
                </Row>
                <Row label={t('EMAIL')} help={t('SET_EMAIL_HELP', 'Contact address shown to customers and used as the sender for notifications.')} changed={changed('email')} error={fieldError('email')}>
                    <TextField fullWidth size="small" type="email" value={form.email || ''} onChange={(e) => set({ email: e.target.value })} error={!!fieldError('email')} />
                </Row>
                <Row label={t('SET_PHONE_COUNTRIES', 'Phone number countries')}
                    help={t('SET_PHONE_COUNTRIES_HELP', 'Phone numbers are accepted only from these countries, everywhere in the app. With one country it is fixed; with several, the first is the default.')}
                    changed={changed('phoneCountries')} error={fieldError('phoneCountries')}>
                    <PhoneCountriesPicker value={form.phoneCountries} onChange={(v) => set({ phoneCountries: v })} error={fieldError('phoneCountries')} />
                </Row>
                <Row label={t('PHONE_NUMBER')} help={t('SET_PHONE_HELP', 'Support number customers can call or message.')} changed={changed('phoneNumber')} error={fieldError('phoneNumber')}>
                    <PhoneField
                        allowed={String(form.phoneCountries || '').split(',').filter(Boolean)}
                        value={form.phoneNumber || ''}
                        onChange={(value) => {
                            const parsed = value ? parsePhoneNumberFromString(value) : null;
                            set({ phoneNumber: value || '', ...(parsed ? { countryCode: parsed.country, phoneNumberCode: parsed.countryCallingCode } : {}) });
                            if (value && !isValidPhoneNumber(value)) setErrors(er => ({ ...er, phoneNumber: t('ERR_PHONE_INVALID') }));
                            else setErrors(er => { const rest = { ...er }; delete rest.phoneNumber; return rest; });
                        }}
                        error={!!fieldError('phoneNumber')}
                        className="mui-phone-input"
                    />
                </Row>
                <Row label={t('CURRENCY')} help={t('SET_CURRENCY_HELP', 'Default currency for prices, totals and reports.')} changed={changed('currencyId')} error={fieldError('currencyId')}>
                    <Autocomplete
                        size="small"
                        options={currencies}
                        getOptionLabel={(o) => o?.name || o?.code || ''}
                        value={currencies.find(c => c.id === form.currencyId) || null}
                        onChange={(e, v) => set({ currencyId: v?.id || '' })}
                        isOptionEqualToValue={(o, v) => o.id === v.id}
                        renderInput={(p) => <TextField {...p} error={!!fieldError('currencyId')} />}
                    />
                </Row>
                <Row label={t('TIMEZONE')} help={t('SET_TIMEZONE_HELP', 'Used for dates, reports and scheduled e-mails.')} changed={changed('timeZoneId')} error={fieldError('timeZoneId')}>
                    <Autocomplete
                        size="small"
                        options={timeZones}
                        getOptionLabel={(o) => o?.name || o?.displayName || ''}
                        value={timeZones.find(z => z.id === form.timeZoneId) || null}
                        onChange={(e, v) => set({ timeZoneId: v?.id || '' })}
                        isOptionEqualToValue={(o, v) => o.id === v.id}
                        renderInput={(p) => <TextField {...p} error={!!fieldError('timeZoneId')} />}
                    />
                </Row>
            </>
        ),
        security: (
            <>
                <Row label={t('EMAIL_VERIFICATION_REQUIRED')} help={t('SET_EMAILVER_HELP', 'New accounts must confirm their email before they can sign in.')} changed={changed('isEmailVerificationRequired')}>
                    {toggle('isEmailVerificationRequired')}
                </Row>
                <Row label={t('PHONE_NUMBER_VERIFICATION_REQUIRED')} help={t('SET_PHONEVER_HELP', 'New accounts must confirm their phone number with a code.')} changed={changed('isPhoneNumberVerificationRequired')}>
                    {toggle('isPhoneNumberVerificationRequired')}
                </Row>
                <Row label={t('TWO_FACTOR_LOGIN')} help={t('TWO_FACTOR_LOGIN_DESC')} changed={changed('twoFactorMode')}>
                    <Autocomplete
                        size="small"
                        disableClearable
                        options={twoFactorModes}
                        getOptionLabel={(o) => t(`TWO_FACTOR_${o.id}`, o.name)}
                        value={twoFactorModes.find(o => o.id === form.twoFactorMode) || twoFactorModes[0] || null}
                        onChange={(e, v) => set({ twoFactorMode: v?.id || 'Off' })}
                        isOptionEqualToValue={(o, v) => o.id === v.id}
                        renderInput={(p) => <TextField {...p} />}
                    />
                </Row>
                <Row label={t('PASSWORD_RESET_MODE', 'Password reset code')} help={t('PASSWORD_RESET_MODE_DESC', 'Where the “forgot password” code is sent. If the account has no email or phone, the other one is used.')} changed={changed('passwordResetMode')}>
                    <Autocomplete
                        size="small"
                        disableClearable
                        options={passwordResetModes}
                        getOptionLabel={(o) => t(`PASSWORD_RESET_${o.id}`, o.name)}
                        value={passwordResetModes.find(o => o.id === form.passwordResetMode) || passwordResetModes[0] || null}
                        onChange={(e, v) => set({ passwordResetMode: v?.id || 'Email' })}
                        isOptionEqualToValue={(o, v) => o.id === v.id}
                        renderInput={(p) => <TextField {...p} />}
                    />
                </Row>
                {isSuper && (
                    <Row label={t('AUDIT_LOG')} help={t('AUDIT_LOG_DESC')} changed={changed('enableAuditLog')}>
                        {toggle('enableAuditLog')}
                    </Row>
                )}
            </>
        ),
        login: (
            <>
                {errors.login && <div className="set-banner-error"><LuCircleAlert />{errors.login}</div>}
                <Row label={t('LOGIN_EMAIL_PASSWORD')} help={t('SET_LOGIN_EP_HELP', 'Email address and password.')} changed={changed('allowEmailPasswordLogin')}>{toggle('allowEmailPasswordLogin')}</Row>
                <Row label={t('LOGIN_PHONE_PASSWORD')} help={t('SET_LOGIN_PP_HELP', 'Phone number and password.')} changed={changed('allowPhonePasswordLogin')}>{toggle('allowPhonePasswordLogin')}</Row>
                <Row label={t('LOGIN_EMAIL_OTP')} help={t('LOGIN_OTP_HINT')} changed={changed('allowEmailOtpLogin')}>{toggle('allowEmailOtpLogin')}</Row>
                <Row label={t('LOGIN_PHONE_OTP')} help={t('LOGIN_OTP_HINT')} changed={changed('allowPhoneOtpLogin')}>{toggle('allowPhoneOtpLogin')}</Row>
            </>
        ),
        lockout: (
            <>
                <Row label={t('SET_LOCK_ATTEMPTS', 'Lock the account after')} help={t('SET_LOCK_ATTEMPTS_HELP', 'Wrong passwords or sign-in codes in a row. A successful sign-in resets the count.')} changed={changed('lockoutMaxFailedAttempts') || changed('lockoutMinutes')} wide>
                    <div className="set-code-limits two">
                        {num('lockoutMaxFailedAttempts', t('SET_ATTEMPTS', 'Attempts'), t('SET_UNIT_TRIES', 'tries'))}
                        {num('lockoutMinutes', t('SET_LOCK_FOR', 'Lock for'), t('MINUTES_SHORT', 'min'))}
                    </div>
                </Row>
                <Row label={t('SET_LOCK_ESCALATE', 'Longer locks when it repeats')} help={t('SET_LOCK_ESCALATE_HELP', 'Locked again within 24 hours → 1 hour, then 24 hours. Stops slow password guessing.')} changed={changed('lockoutEscalate')}>
                    {toggle('lockoutEscalate')}
                </Row>
                <Row label={t('SET_WRONG_CODES', 'Cancel a code after')} help={t('SET_WRONG_CODES_HELP', 'Wrong tries before a sign-in, verification or reset code stops working and a new one is needed.')} changed={changed('maxWrongCodeAttempts')}>
                    {num('maxWrongCodeAttempts', t('SET_ATTEMPTS', 'Attempts'), t('SET_UNIT_TRIES', 'tries'))}
                </Row>
                <Row label={t('SET_IP_BLOCK', 'Block an IP address after')} help={t('SET_IP_BLOCK_HELP', 'Failed sign-ins from one internet connection, for any accounts — stops someone trying many accounts.')} changed={changed('ipMaxFailedAttempts') || changed('ipWindowMinutes') || changed('ipBlockMinutes')} wide>
                    <div className="set-code-limits">
                        {num('ipMaxFailedAttempts', t('SET_FAILURES', 'Failures'), t('SET_UNIT_TRIES', 'tries'))}
                        {num('ipWindowMinutes', t('SET_WITHIN', 'Within'), t('MINUTES_SHORT', 'min'))}
                        {num('ipBlockMinutes', t('SET_BLOCK_FOR', 'Block for'), t('MINUTES_SHORT', 'min'))}
                    </div>
                </Row>
                <Row label={t('SET_LOCK_NOTIFY', 'Tell the account owner')} help={t('SET_LOCK_NOTIFY_HELP', 'Send an e-mail (and SMS) security alert when their account gets locked.')} changed={changed('notifyOnLockout')}>
                    {toggle('notifyOnLockout')}
                </Row>
            </>
        ),
        codes: (
            <>
                {[
                    ['codeLimitPer5Min', 'codeLimitPerHour', 'codeLimitPerDay', t('SET_CODE_PER_ACCOUNT', 'Per account'), t('SET_CODE_PER_ACCOUNT_HELP', 'Codes of one kind for the same email or phone number.')],
                    ['codeIpLimitPer5Min', 'codeIpLimitPerHour', 'codeIpLimitPerDay', t('SET_CODE_PER_IP', 'Per IP address'), t('SET_CODE_PER_IP_HELP', 'All codes requested from one internet connection, for any account. Stops one person from flooding many accounts or numbers.')],
                ].map(([k5, k60, k24, label, help]) => (
                    <Row key={k5} label={label} help={help} changed={changed(k5) || changed(k60) || changed(k24)} wide>
                        <div className="set-code-limits">
                            {[[k5, t('SET_CODE_5MIN', '5 minutes')], [k60, t('SET_CODE_1H', '1 hour')], [k24, t('SET_CODE_24H', '24 hours')]].map(([key, win]) => (
                                <TextField
                                    key={key}
                                    size="small"
                                    type="number"
                                    label={<>{changed(key) && <span className="set-dot" aria-hidden />}{win}</>}
                                    value={form[key] ?? ''}
                                    onChange={(e) => set({ [key]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                                    slotProps={{ htmlInput: { min: 0, max: 100000 }, input: { endAdornment: <span className="set-unit">{t('SET_CODE_UNIT', 'codes')}</span> } }}
                                />
                            ))}
                        </div>
                    </Row>
                ))}
            </>
        ),
        signup: (
            <Row label={t('ALLOW_SIGNUP')} help={t('SET_SIGNUP_HELP', 'Show the “Create account” option on the sign-in page.')} changed={changed('showDashboardSignup')}>
                {toggle('showDashboardSignup')}
            </Row>
        ),
        address: (
            <>
                <div className="set-matrix" role="table">
                    <div className="set-matrix-head" role="row">
                        <span>{t('FIELD', 'Field')}</span>
                        <span>{t('VISIBLE')}</span>
                        <span>{t('REQUIRED')}</span>
                    </div>
                    {ADDRESS_FIELDS.map(([k, label]) => {
                        const vis = `is${k}Visible`;
                        const req = `is${k}Required`;
                        return (
                            <div key={k} className="set-matrix-row" role="row">
                                <span className="set-row-label">
                                    {(changed(vis) || changed(req)) && <span className="set-dot" aria-hidden />}
                                    {t(label)}
                                </span>
                                {/* Hiding a field also makes it optional; requiring it also shows it. */}
                                <span><Switch size="small" checked={!!form[vis]} onChange={() => set({ [vis]: !form[vis], ...(!form[vis] ? {} : { [req]: false }) })} /></span>
                                <span><Switch size="small" checked={!!form[req]} onChange={() => set({ [req]: !form[req], ...(!form[req] ? { [vis]: true } : {}) })} /></span>
                            </div>
                        );
                    })}
                </div>
                <Row label={t('GOOGLE_ADDRESS_VALIDATION')} help={t('SET_GOOGLE_HELP', 'Check addresses against Google Maps when customers save them.')} changed={changed('googleAddressValidation')}>
                    {toggle('googleAddressValidation')}
                </Row>
            </>
        ),
        mobile: (
            <>
                <Row label={t('ANDROID_APP_LINK')} help={t('SET_ANDROID_HELP', 'Google Play link shown on the website.')} changed={changed('androidAppLink')}>
                    <TextField fullWidth size="small" placeholder="https://play.google.com/…" value={form.androidAppLink || ''} onChange={(e) => set({ androidAppLink: e.target.value })} />
                </Row>
                <Row label={t('IOS_APP_LINK')} help={t('SET_IOS_HELP', 'App Store link shown on the website.')} changed={changed('iOSAppLink')}>
                    <TextField fullWidth size="small" placeholder="https://apps.apple.com/…" value={form.iOSAppLink || ''} onChange={(e) => set({ iOSAppLink: e.target.value })} />
                </Row>
                <Row label={t('CHECK_UPDATE_VERSION')} help={t('SET_CHECKUPD_HELP', 'The app checks for a newer version when it opens.')} changed={changed('checkUpdateVersion')}>{toggle('checkUpdateVersion')}</Row>
                <Row label={t('UPDATE_REQUIRED')} help={t('SET_UPDREQ_HELP', 'Block older app versions until the user updates.')} changed={changed('updateRequired')}>{toggle('updateRequired')}</Row>
                <Row label={t('INITIALIZE_FIREBASE')} help={t('SET_FIREBASE_HELP', 'Enable push notifications through Firebase.')} changed={changed('initializeFirebase')}>{toggle('initializeFirebase')}</Row>
                <Row label={t('SHOW_SIGNUP_PAGE')} help={t('SET_APPSIGNUP_HELP', 'Let people create an account from the mobile app.')} changed={changed('showSingupPage')}>{toggle('showSingupPage')}</Row>
                <Row label={t('IMAGE_QUALITY')} help={t('SET_IMGQ_HELP', 'Compression for uploaded photos. Lower is smaller and faster; higher is sharper.')} changed={changed('imageQuality')} wide>
                    <div className="set-slider">
                        <Slider size="small" value={Number(form.imageQuality ?? 80)} min={30} max={100} step={1} onChange={(_, v) => set({ imageQuality: v })} />
                        <span className="set-slider-value">{form.imageQuality ?? 80}%</span>
                    </div>
                </Row>
            </>
        ),
        store: (
            <div className="set-grid-2">
                {[['compnayLogoWidth', 'LOGO_WIDTH'], ['compnayLogoHeight', 'LOGO_HEIGHT'], ['compnayBackgroundWidth', 'BG_WIDTH'], ['compnayBackgroundHeight', 'BG_HEIGHT']].map(([key, label]) => (
                    <TextField
                        key={key}
                        size="small"
                        type="number"
                        label={<>{changed(key) && <span className="set-dot" aria-hidden />}{t(label)}</>}
                        value={form[key] ?? ''}
                        onChange={(e) => set({ [key]: e.target.value })}
                        slotProps={{ input: { endAdornment: <span className="set-unit">px</span> } }}
                    />
                ))}
            </div>
        ),
    };

    return (
        <Box className={`set-page${dirty ? ' is-dirty' : ''}`}>
            <div className="set-header">
                <div>
                    <Typography component="h1" className="dt-title-text">{t('SETTINGS', 'Settings')}</Typography>
                    <div className="set-subtitle">{t('SET_SUBTITLE', 'Configure your store, sign-in and customer forms')}</div>
                </div>
            </div>

            <div className="set-layout">
                <nav className="set-nav" aria-label={t('SETTINGS', 'Settings')}>
                    {sections.map(s => {
                        const changes = sectionChangeCount(s);
                        const errs = sectionErrorCount(s);
                        return (
                            <button
                                key={s.id}
                                type="button"
                                className={`set-nav-item${active === s.id ? ' active' : ''}`}
                                onClick={() => { setActive(s.id); sectionRefs.current[s.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                            >
                                <span className="set-nav-icon">{s.icon}</span>
                                <span className="set-nav-label">{t(...s.title)}</span>
                                {errs > 0 ? <span className="set-badge error">{errs}</span> : changes > 0 ? <span className="set-badge">{changes}</span> : null}
                            </button>
                        );
                    })}
                </nav>

                <div className="set-sections">
                    {sections.map(s => (
                        <section key={s.id} className="set-card" data-section={s.id} ref={(el) => { sectionRefs.current[s.id] = el; }}>
                            <header className="set-card-head">
                                <span className="set-card-icon">{s.icon}</span>
                                <div>
                                    <h2 className="set-card-title">{t(...s.title)}</h2>
                                    <p className="set-card-desc">{t(...s.desc)}</p>
                                </div>
                            </header>
                            <div className="set-card-body">{body[s.id]}</div>
                        </section>
                    ))}
                </div>
            </div>

            {/* save bar — only when something changed */}
            <div className={`set-savebar${dirty ? ' show' : ''}`} role="region" aria-live="polite" aria-hidden={!dirty}>
                <span className="set-savebar-text">
                    <span className="set-dot" aria-hidden />
                    {t('N_UNSAVED_CHANGES', '{{count}} unsaved changes', { count: changedKeys.length })}
                </span>
                <span className="set-savebar-actions">
                    <Button color="inherit" startIcon={<LuRotateCcw />} onClick={discard} disabled={saving}>{t('DISCARD', 'Discard')}</Button>
                    <Button variant="contained" startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <LuSave />} onClick={save} disabled={saving}>
                        {saving ? t('SAVING', 'Saving…') : t('SAVE_CHANGES', 'Save changes')}
                    </Button>
                </span>
            </div>
        </Box>
    );
}

