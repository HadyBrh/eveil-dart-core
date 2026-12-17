import axios from 'axios';
import i18n from '../i18n/i18n';
import { userIsActive, goToLogin, broadcast, rememberReason } from './authSession';
import { busyStart, busyEnd, isReadOnlyEndpoint } from './busy';

axios.defaults.withCredentials = true;

axios.interceptors.request.use(
    (config) => {
        const lang = getCookie("lang") || i18n.language || "en";
        config.headers["Accept-Language"] = lang;
        // Not caused by the person using the page (timers / polls) → don't count as activity,
        // so the idle sign-out still works when a page is left open.
        if (config.background || !userIsActive()) config.headers["X-Background"] = "1";
        return config;
    },
    (error) => Promise.reject(error)
);

// A real request went through → other tabs know the session is alive (their idle warning resyncs).
axios.interceptors.response.use(
    (res) => {
        // The server refused this device's session on this request (any endpoint, even a public one)
        // → signed out: every tab goes to the login page, which says why.
        const reason = res?.headers?.['x-auth-reason'];
        if (reason) { rememberReason(reason); broadcast({ type: 'signed-out', reason }); goToLogin(reason); return res; }
        if (res?.config && !res.config.headers?.["X-Background"]) broadcast({ type: 'active' });
        return res;
    },
    (error) => {
        const reason = error?.response?.headers?.['x-auth-reason'];
        if (reason) rememberReason(reason);
        return Promise.reject(error);
    }
);

// The server's error → text for the screen. Handles { message }, a list of messages, and a raw
// list of { code, description } (never shows JSON to the person).
function readableError(data) {
    if (data == null || data === '') return '';
    if (typeof data === 'string') return data;
    if (Array.isArray(data)) return data.map((e) => (typeof e === 'string' ? e : e?.description || e?.message || '')).filter(Boolean).join(' ');
    if (data.message != null) return readableError(data.message);
    if (data.title) return data.title; // ASP.NET validation problem
    return '';
}

/**
 * The server's per-field problems → { field: message } (first message of each field, camelCase keys),
 * or null. Reads our { errors: { email: '…' } } and ASP.NET's { errors: { Email: ['…'] } }.
 * `aliases` renames server fields to the form's own names, e.g. { phoneNumber: 'phone' }.
 */
export function fieldErrorsOf(data, aliases = {}) {
    const raw = data && typeof data === 'object' && !Array.isArray(data) ? data.errors : null;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
        const msg = Array.isArray(value) ? value.find((v) => typeof v === 'string' && v) : value;
        if (typeof msg !== 'string' || !msg) continue;
        const camel = key.replace(/^\$\./, '').replace(/^[A-Z]/, (c) => c.toLowerCase());
        out[aliases[camel] || camel] = msg;
    }
    return Object.keys(out).length ? out : null;
}

function getCookie(name) {
    return document.cookie.split("; ").find((row) => row.startsWith(name + "="))?.split("=")[1];
}

const handleUnauthorized = (error) => {
    // Signed out (expired, signed out elsewhere, password changed, account disabled…) → the login
    // page, which says why (?reason=CODE). Never from the public pages themselves (they would
    // reload forever: the login page also asks "who am I" and gets a 401).
    if (error.response?.status === 401) {
        const code = error.response?.data?.code;
        // A failed sign-in attempt also answers 401 — that is not "your session ended".
        if (/\/api\/account\/(login|verify|login-otp)/i.test(error.config?.url || '')) return;
        broadcast({ type: 'signed-out', reason: code || 'SESSION_ENDED' });
        goToLogin(code && code !== 'UNAUTHENTICATED' ? code : null);
    }
};

export const GetLoggedInUser = async () => {
    try {
        const response = await axios.get('/api/Account/GetLoggedInUser');
        localStorage.setItem('user', JSON.stringify(response.data));
        return response.data;
    } catch (error) {
        handleUnauthorized(error);
    }
};

// options.busy: true/false forces the "Working…" overlay on/off; by default actions show it
// and read-only endpoints (Get…, List, Preview…) don't — see Services/busy.js.
export const PostAction = async (api, data, options = {}) => {
    const busy = options.busy ?? !isReadOnlyEndpoint(api);
    if (busy) busyStart();
    try {
        const isFormData = data instanceof FormData;

        const response = await axios.post(api, data, {
            headers: isFormData
                ? {}
                : { 'Content-Type': 'application/json' },
        });

        return { success: true, data: response.data };
    } catch (error) {
        handleUnauthorized(error);
        return {
            success: false,
            error: readableError(error.response?.data) || error.message || 'Unknown error',
            // the full error body and status (e.g. { code, retryAfterSeconds } for rate limits)
            status: error.response?.status,
            data: error.response?.data,
            // { field: message } when the server checked the whole form (shown under each input)
            fieldErrors: fieldErrorsOf(error.response?.data),
        };
    } finally {
        if (busy) busyEnd();
    }
};



export const GetAction = async (api) => {
    try {
        const response = await axios.get(api);
        return response.data;
    } catch (error) {
        handleUnauthorized(error);
    }
};

export const GetPaged = async (api, pagingModel) => {
    try {
        const response = await axios.post(api, pagingModel);
        return response.data;
    } catch (error) {
        handleUnauthorized(error);
    }
};
