import { useState } from 'react';
import OrderCard from '../components/OrderCard';
import { errorMessage, storeApi } from '../lib/api';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

const inputClass = 'tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:outline-none tw:focus:border-accent';

// /track-order — no account needed: order number + the phone used at checkout.
export default function TrackOrderPage() {
    const { t } = useT();
    useTitle(t('Track your order'));
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState(null);
    const [order, setOrder] = useState(null);

    const submit = async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setChecking(true);
        setError(null);
        setOrder(null);
        try {
            setOrder(await storeApi.trackOrder(Number(form.get('orderNumber')), String(form.get('phone') || '')));
        } catch (err) {
            setError(err?.response?.status === 429
                ? t('Too many tries — please wait a minute and try again.')
                : errorMessage(err, "We couldn't find that order."));
        } finally {
            setChecking(false);
        }
    };

    return (
        <div className="tw:mx-auto tw:max-w-md tw:px-6 tw:py-14">
            <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('Track your order')}</h1>
            <p className="tw:mt-2 tw:text-foreground/70">{t('Enter the phone number you checked out with and your order number.')}</p>

            <form onSubmit={submit} className="tw:mt-8 tw:flex tw:flex-col tw:gap-4">
                <div className="tw:flex tw:flex-col tw:gap-1">
                    <label htmlFor="phone" className="tw:text-sm tw:font-medium">{t('Phone number')}</label>
                    <input id="phone" name="phone" type="tel" required placeholder={t('The number you checked out with')} dir="ltr" className={`${inputClass} tw:text-start`} />
                </div>
                <div className="tw:flex tw:flex-col tw:gap-1">
                    <label htmlFor="orderNumber" className="tw:text-sm tw:font-medium">{t('Order number')}</label>
                    <input id="orderNumber" name="orderNumber" type="number" min="1" required placeholder={t('e.g. 1001')} className={inputClass} />
                </div>
                <button
                    type="submit"
                    disabled={checking}
                    className="tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90 tw:active:scale-95 tw:disabled:cursor-not-allowed tw:disabled:opacity-50"
                >
                    {checking ? t('Checking…') : t('Check status')}
                </button>
            </form>

            {error && <p className="tw:mt-6 tw:rounded-md tw:bg-red-50 tw:px-3 tw:py-2 tw:text-sm tw:text-red-700">{error}</p>}
            {order && <div className="tw:mt-6"><OrderCard order={order} /></div>}
        </div>
    );
}
