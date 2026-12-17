/*
  "Confirm it's you" for sensitive actions (sign out other devices, change password).

    const res = await withStepUp(() => PostAction('/api/Auth/Sessions/RevokeOthers', {}));

  If the server answers 403 { code: 'STEP_UP_REQUIRED' }, the <StepUpDialog/> (mounted once in the
  layout) asks for a code sent to the owner's e-mail / phone; once confirmed, the action is retried.
  Confirmed = good for Auth:StepUpMinutes (10 min) on this device, so it isn't asked again and again.
*/
let opener = null; // set by StepUpDialog: () => Promise<boolean>

export function registerStepUp(fn) {
    opener = fn;
    return () => { if (opener === fn) opener = null; };
}

export function confirmItsYou() {
    return opener ? opener() : Promise.resolve(false);
}

const needsStepUp = (res) => res && res.success === false && res.status === 403 && res.data?.code === 'STEP_UP_REQUIRED';

/** Runs a PostAction-style call; asks "confirm it's you" once when the server requires it. */
export async function withStepUp(call) {
    const first = await call();
    if (!needsStepUp(first)) return first;
    const ok = await confirmItsYou();
    if (!ok) return { ...first, cancelled: true };
    return call();
}
