/*
  "The app is doing something the person asked for" — a counter shared by the whole app.
  While it is above zero, <BusyOverlay> covers the screen with a spinner so nothing else can be
  clicked (no double-submits, no leaving half-way through a bulk change).

  PostAction counts automatically for actions (save / delete / enable / send…). Reads that only
  load data (Get…, List, Preview…, search-as-you-type) never count, and neither do requests made
  with { busy: false }.
*/
let count = 0;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(count));

export function busyStart() { count += 1; emit(); }
export function busyEnd() { count = Math.max(0, count - 1); emit(); }

export function subscribeBusy(fn) {
    listeners.add(fn);
    fn(count);
    return () => listeners.delete(fn);
}

/** Runs `work` (a promise or a function returning one) with the overlay shown. */
export async function withBusy(work) {
    busyStart();
    try { return await (typeof work === 'function' ? work() : work); }
    finally { busyEnd(); }
}

// Endpoints that only read data → no overlay (the page/table shows its own loading state).
const READ_ONLY = /\/(Get[A-Za-z]*|GetPaged|List|Samples|Recipients|Preview[A-Za-z]*)$/i;
export const isReadOnlyEndpoint = (url = '') => READ_ONLY.test(String(url).split('?')[0]);
