import { useEffect, useRef } from 'react';
import MuiAutocomplete from '@mui/material/Autocomplete';

/*
  MUI Autocomplete for forms + one rule: when there is exactly ONE option and nothing is chosen,
  that option is chosen by itself (e.g. one enabled country → it is already filled in).
  Same props as MUI's. It does nothing when:
    • the field already has a value, is disabled / read-only, or is still loading its options;
    • `multiple` or `freeSolo` (lists of people, free text, search-as-you-type);
    • the person cleared it themselves (it is not filled in again until the option changes);
    • autoSelectSingle={false} is passed.
  Filters do not use this on purpose: picking a filter by itself would hide rows silently.
*/
const keyOf = (o, getOptionLabel) => {
    if (o == null) return '';
    if (typeof o !== 'object') return String(o);
    return String(o.id ?? o.value ?? o.code ?? (getOptionLabel ? getOptionLabel(o) : JSON.stringify(o)));
};

export default function Autocomplete({ autoSelectSingle = true, ...props }) {
    const { options, value, onChange, multiple, freeSolo, disabled, readOnly, loading, getOptionLabel } = props;
    const only = Array.isArray(options) && options.length === 1 ? options[0] : null;
    const empty = value == null || value === '' || (Array.isArray(value) && value.length === 0);
    const picked = useRef(null); // the option this field already filled in once

    useEffect(() => {
        if (!autoSelectSingle || multiple || freeSolo || disabled || readOnly || loading) return;
        if (only == null || !empty || typeof onChange !== 'function') return;
        const key = keyOf(only, getOptionLabel);
        if (picked.current === key) return; // filled before, then cleared by the person → leave it
        picked.current = key;
        onChange({ type: 'autoselect', target: { value: only } }, only, 'selectOption', { option: only });
    });

    return <MuiAutocomplete {...props} />;
}
