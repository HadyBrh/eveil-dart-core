import { useMemo } from 'react';
import { Autocomplete, Chip, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { getCountries, getCountryCallingCode } from 'react-phone-number-input';
import en from 'react-phone-number-input/locale/en.json';
import ar from 'react-phone-number-input/locale/ar.json';
import ReactCountryFlag from 'react-country-flag';

/*
  Settings → General → Phone number countries: which countries' numbers the site accepts.
  value / onChange use a comma-separated ISO list ("LB" or "LB,AE"); the first one is the default.
*/
export default function PhoneCountriesPicker({ value, onChange, error }) {
    const { t, i18n } = useTranslation();
    const labels = (i18n.language || '').startsWith('ar') ? ar : en;
    const all = useMemo(() => getCountries().slice().sort((a, b) => (labels[a] || a).localeCompare(labels[b] || b)), [labels]);
    const selected = String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
    const name = (c) => labels[c] || c;
    const code = (c) => { try { return '+' + getCountryCallingCode(c); } catch { return ''; } };
    const Flag = ({ c }) => <ReactCountryFlag countryCode={c} svg style={{ width: '1.2em', height: '0.9em', borderRadius: 2 }} aria-hidden />;

    return (
        <Autocomplete
            multiple
            size="small"
            options={all}
            value={selected}
            disableCloseOnSelect
            filterSelectedOptions
            onChange={(e, v) => onChange(v.join(','))}
            getOptionLabel={(c) => `${name(c)} ${code(c)} ${c}`}
            renderOption={(props, c) => {
                const { key, ...rest } = props;
                return (
                    <li key={key} {...rest} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <Flag c={c} /><span style={{ flex: 1 }}>{name(c)}</span><span className="ltr" style={{ opacity: 0.6, fontSize: 12.5 }}>{code(c)}</span>
                    </li>
                );
            }}
            renderValue={(items, getItemProps) => items.map((c, i) => {
                const { key, ...chip } = getItemProps({ index: i });
                return <Chip key={key} size="small" {...chip} icon={<span style={{ display: 'inline-flex', marginInlineStart: 6 }}><Flag c={c} /></span>}
                    label={<span>{name(c)} <span className="ltr" style={{ opacity: 0.65 }}>{code(c)}</span>{i === 0 && items.length > 1 ? ` · ${t('PC_DEFAULT', 'default')}` : ''}</span>} />;
            })}
            renderInput={(p) => <TextField {...p} placeholder={selected.length ? '' : t('PC_PICK', 'Choose countries…')} error={!!error} />}
        />
    );
}
