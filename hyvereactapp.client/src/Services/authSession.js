/*
  Sign-in session helpers shared by the whole app.

  • Activity: a request counts as "the user is active" only when the person used the page
    (click / key / scroll / touch) in the last ACTIVE_WINDOW_MS. Automatic polls
    (e.g. session pings) are sent with "X-Background: 1", so leaving a page open never keeps a
    session alive forever — the server's idle sign-out works like on bank / Google sites.
  • Tabs in step: signing out (or being signed out) in one tab signs out every tab; "Stay signed
    in" in one tab closes the warning in the others. (BroadcastChannel, with a localStorage fallback.)
*/

const ACTIVE_WINDOW_MS = 15000;
const CHANNEL = 'hyve-auth';
const STORAGE_KEY = 'hyve-auth-event';

let lastInput = Date.now(); // page load counts as activity (the user opened / reloaded it)

const onInput = () => { lastInput = Date.now(); };
if (typeof window !== 'undefined') {
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((e) => window.addEventListener(e, onInput, { passive: true, capture: true }));
}

export const lastUserInput = () => lastInput;
export const userIsActive = () => Date.now() - lastInput < ACTIVE_WINDOW_MS;

// ---- cross-tab messages
let channel = null;
try { channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null; } catch { channel = null; }
const listeners = new Set();

const deliver = (msg) => { listeners.forEach((fn) => { try { fn(msg); } catch { /* listener error */ } }); };
if (channel) channel.onmessage = (e) => deliver(e.data);
if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
        if (e.key !== STORAGE_KEY || !e.newValue) return;
        try { deliver(JSON.parse(e.newValue)); } catch { /* ignore */ }
    });
}

export function broadcast(msg) {
    const m = { ...msg, at: Date.now() };
    try {
        if (channel) channel.postMessage(m);
        else localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
    } catch { /* private mode */ }
}

export function onAuthMessage(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

// ---- why the session ended: several requests come back at once (the first one also removes the
// cookie, so later ones may only say "not signed in") → keep the FIRST real reason for the login page.
const REASON_KEY = 'hyve-auth-reason';
const MEANINGFUL = new Set(['SESSION_IDLE', 'SESSION_EXPIRED', 'SESSION_REVOKED', 'PASSWORD_CHANGED', 'ACCOUNT_INACTIVE', 'SESSION_UPGRADE', 'SESSION_ENDED']);

export function rememberReason(code) {
    if (!code || !MEANINGFUL.has(code)) return;
    try {
        if (!sessionStorage.getItem(REASON_KEY)) sessionStorage.setItem(REASON_KEY, code);
    } catch { /* private mode */ }
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('auth-reason', { detail: code }));
}

/** The reason to show on the login page. Kept until the next successful sign-in (clearReason). */
export function peekReason() {
    try { return sessionStorage.getItem(REASON_KEY); } catch { return null; }
}

export function clearReason() {
    try { sessionStorage.removeItem(REASON_KEY); } catch { /* ignore */ }
}

// ---- signed out (here or in another tab) → the login page, saying why
let leaving = false;
export function goToLogin(reason) {
    rememberReason(reason);
    if (leaving) return;
    leaving = true;
    try { localStorage.removeItem('user'); } catch { /* ignore */ }
    const publicPage = /^\/(login|register|verify|contact-undo|password-cancel|products|search|contact|about|cart|checkout|track-order|account|wishlist)?(\/|$)/i.test(window.location.pathname);
    if (publicPage) { leaving = false; return; }
    const here = window.location.pathname + window.location.search;
    const q = new URLSearchParams();
    if (reason) q.set('reason', reason);
    if (here && here !== '/' && here !== '/dashboard') q.set('next', here);
    window.location.href = '/login' + (q.toString() ? '?' + q.toString() : '');
}

/** Call after this tab signed out on purpose: the other tabs follow. */
export function announceSignedOut(reason = 'SIGNED_OUT') {
    broadcast({ type: 'signed-out', reason });
}

onAuthMessage((m) => {
    if (m?.type === 'signed-out') goToLogin(m.reason === 'SIGNED_OUT' ? null : m.reason);
});
