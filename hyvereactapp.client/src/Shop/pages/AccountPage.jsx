import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useUser } from '../../Context/UserContext';
import { announceSignedOut } from '../../Services/authSession';
import { isAdmin } from '../../Utilities/roles';
import LoadingIndicator from '../components/LoadingIndicator';
import OrderCard from '../components/OrderCard';
import { storeApi, useApi } from '../lib/api';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

// /account — signed in: details + "Your orders". Signed out: sign in / create an account.
export default function AccountPage() {
    const { t } = useT();
    useTitle(t('My account'));
    const { user, loadingUser } = useUser();

    if (loadingUser) return <LoadingIndicator />;
    if (!user) return <SignedOut />;
    return <SignedIn user={user} />;
}

function SignedOut() {
    const { t } = useT();
    return (
        <div className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:px-6 tw:py-20 tw:text-center">
            <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('My account')}</h1>
            <p className="tw:text-foreground/70">{t('Sign in to see your orders and their status.')}</p>
            <div className="tw:flex tw:flex-col tw:gap-3 tw:sm:flex-row">
                <Link to="/account/login" className="tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:text-sm tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90 tw:active:scale-95">
                    {t('Sign in')}
                </Link>
                <Link to="/account/signup" className="tw:rounded-full tw:border tw:border-accent-muted tw:px-6 tw:py-3 tw:text-sm tw:font-medium tw:text-foreground tw:transition tw:hover:border-accent tw:hover:text-accent">
                    {t('Create an account')}
                </Link>
            </div>
            <p className="tw:text-sm tw:text-foreground/50">
                {t('Ordered without signing in, or on another device?')} <Link to="/track-order" className="tw:text-accent tw:underline">{t('Track an order')}</Link>
            </p>
        </div>
    );
}

function SignedIn({ user }) {
    const { t } = useT();
    const { data: orders, loading, error } = useApi(() => storeApi.myOrders(), user.id);
    const [leaving, setLeaving] = useState(false);

    // Sign out, then reload on the home page so every part of the app forgets the account.
    const logout = async () => {
        setLeaving(true);
        try { await axios.post('/api/account/logout'); } catch { /* the cookie is removed anyway */ }
        announceSignedOut();
        try { localStorage.removeItem('user'); } catch { /* ignore */ }
        window.location.href = '/';
    };

    return (
        <div className="tw:mx-auto tw:max-w-2xl tw:px-6 tw:py-10">
            <div className="tw:flex tw:items-center tw:justify-between tw:gap-4">
                <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('My account')}</h1>
                <button type="button" onClick={logout} disabled={leaving} className="tw:text-sm tw:text-accent tw:hover:underline tw:disabled:opacity-50">
                    {leaving ? t('Signing out…') : t('Log out')}
                </button>
            </div>
            <p className="tw:mt-1 tw:text-foreground/60">{user.fullName || user.email}{user.fullName && user.email ? ` · ${user.email}` : ''}</p>

            <div className="tw:mt-3 tw:flex tw:flex-wrap tw:gap-4 tw:text-sm">
                <Link to="/account/details" className="tw:text-accent tw:hover:underline">{t('Edit my details')}</Link>
                {isAdmin(user) && <Link to="/dashboard" className="tw:text-accent tw:hover:underline">{t('Go to the admin dashboard')}</Link>}
            </div>

            <h2 className="tw:mt-10 tw:font-serif tw:text-xl tw:text-foreground">{t('Your orders')}</h2>

            {loading ? (
                <LoadingIndicator />
            ) : error ? (
                <p className="tw:mt-3 tw:text-red-700">{t("We couldn't load your orders. Please refresh the page.")}</p>
            ) : orders?.length > 0 ? (
                <ul className="tw:mt-4 tw:flex tw:flex-col tw:gap-4">
                    {orders.map((o) => <li key={o.orderNumber}><OrderCard order={o} /></li>)}
                </ul>
            ) : (
                <p className="tw:mt-3 tw:text-foreground/60">
                    {t('No orders yet — orders you place will show up here.')} <Link to="/products" className="tw:text-accent tw:underline">{t('Browse the collection')}</Link>
                </p>
            )}
        </div>
    );
}
