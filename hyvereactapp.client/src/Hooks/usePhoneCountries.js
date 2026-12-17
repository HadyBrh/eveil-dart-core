import { useEffect, useState } from 'react';
import axios from 'axios';

/*
  Which countries' phone numbers the site accepts (Settings → General → Phone number countries).
  Loaded once from /api/Setting/Public and shared by every phone field. The first one is the default.
*/
const FALLBACK = ['LB'];
let cache = null;          // string[] once loaded
let pending = null;        // the request in flight
const listeners = new Set();

const fromPublic = (data) => {
    const list = Array.isArray(data?.phoneCountries) && data.phoneCountries.length ? data.phoneCountries : FALLBACK;
    return list.map((c) => String(c).toUpperCase());
};

/** App.jsx already loads /api/Setting/Public at start-up → reuse it (no second request). */
export function primePhoneCountries(data) {
    if (!data || pending) return;
    cache = fromPublic(data);
    listeners.forEach((fn) => fn(cache));
}

function load() {
    if (!pending) {
        pending = axios.get('/api/Setting/Public', { background: true })
            .then((r) => { cache = fromPublic(r?.data); })
            .catch(() => { cache = cache || FALLBACK; })
            .finally(() => { pending = null; listeners.forEach((fn) => fn(cache)); });
    }
    return pending;
}

/** Call after the settings were saved: every phone field picks up the new list. */
export function refreshPhoneCountries() {
    return load();
}

export default function usePhoneCountries() {
    const [list, setList] = useState(cache || FALLBACK);
    useEffect(() => {
        listeners.add(setList);
        if (!cache) load(); else setList(cache);
        return () => listeners.delete(setList);
    }, []);
    return list;
}
