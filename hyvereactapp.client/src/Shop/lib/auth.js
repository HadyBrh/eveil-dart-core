// Helpers shared by the shop's Sign in / Create account pages.

export const inputClass = 'tw:w-full tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:outline-none tw:focus:border-accent';
export const primaryButton = 'tw:flex tw:w-full tw:items-center tw:justify-center tw:gap-2 tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:font-medium tw:text-white tw:transition-all tw:hover:bg-accent/90 tw:active:scale-95 tw:disabled:cursor-not-allowed tw:disabled:opacity-50';

export const deviceContext = () => ({ platform: 'React', deviceType: 'Web', os: navigator.platform, browser: navigator.userAgent });

// Where to go after signing in: ?next=/checkout (only local paths), else the shop account.
export const nextFromUrl = () => {
    const n = new URLSearchParams(window.location.search).get('next') || '';
    return n.startsWith('/') && !n.startsWith('//') ? n : '/account';
};

// The server's sign-in answer → "needs a code" details, or null when already signed in.
export const pendingFrom = (data, rememberMe) => (data?.needEmailConfirmation || data?.needPhoneConfirmation
    ? {
        id: data.Id ?? data.id,
        needEmail: !!data.needEmailConfirmation,
        needPhone: !!data.needPhoneConfirmation,
        twoFactorChannel: data.twoFactorChannel,
        rememberMe,
    }
    : null);
