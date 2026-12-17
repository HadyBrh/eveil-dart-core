import PhoneInput, { parsePhoneNumber } from 'react-phone-number-input';
import en from 'react-phone-number-input/locale/en.json';
import ar from 'react-phone-number-input/locale/ar.json';
import flags from 'react-phone-number-input/flags'; // bundled flags (no outside image website)
import 'react-phone-number-input/style.css';
import { useTranslation } from 'react-i18next';
import { useFormControl } from '@mui/material/FormControl';
import usePhoneCountries from '../Hooks/usePhoneCountries';
import PhoneCountrySelect from './PhoneCountrySelect';

/*
  The ONE phone number field of the app (login, sign-up, addresses, users, profile, settings …).
    • only the countries allowed in Settings → General → Phone number countries;
    • one country  → the country is fixed (selector locked), the user just types the number;
    • several      → the selector lists only those;
    • the "+961" part can't be typed over, so numbers from other countries can't be entered.
  A number already saved from a country that is no longer allowed is still shown (not wiped);
  the server refuses NEW numbers from other countries anyway (Helpers/PhonePolicy.cs).
  Everything else (value, onChange, id, disabled, …) passes straight to react-phone-number-input.
*/
export default function PhoneField({ value, onChange, className = 'mui-phone-input', disabled, error, allowed: allowedProp, ...rest }) {
    const { i18n } = useTranslation();
    // red border like the other inputs: from `error`, or from the <FormControl error> around it
    const fc = useFormControl();
    const invalid = !!(error ?? fc?.error);
    const saved = usePhoneCountries();
    const allowed = Array.isArray(allowedProp) && allowedProp.length ? allowedProp : saved;
    let current = null;
    try { current = value ? parsePhoneNumber(value)?.country : null; } catch { current = null; }
    const countries = current && !allowed.includes(current) ? [...allowed, current] : allowed;
    const single = countries.length === 1;
    return (
        <PhoneInput
            // the list can change once the settings load → start fresh with the right default
            key={countries.join(',')}
            {...rest}
            value={value}
            onChange={onChange}
            disabled={disabled}
            countries={countries}
            flags={flags}
            defaultCountry={allowed[0]}
            labels={(i18n.language || '').startsWith('ar') ? ar : en}
            international
            countryCallingCodeEditable={false}
            addInternationalOption={false}
            countrySelectComponent={PhoneCountrySelect}
            countrySelectProps={{ disabled, readOnly: single }}
            className={`${className}${single ? ' phone-single' : ''}${invalid ? ' phone-error' : ''}`}
            aria-invalid={invalid || undefined}
        />
    );
}

/** Is a (complete) number from one of the allowed countries? For form checks before saving. */
export function isAllowedPhone(value, allowed) {
    if (!value) return true;
    try { return allowed.includes(parsePhoneNumber(value)?.country); } catch { return false; }
}
