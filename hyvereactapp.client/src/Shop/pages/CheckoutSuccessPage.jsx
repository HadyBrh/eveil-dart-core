import { useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { money, siteConfig } from '../lib/site';
import { useTitle } from '../lib/useTitle';
import { purchase } from '../lib/analytics';
import { useT } from '../lib/i18n';

// /checkout/success?order=1001&total=45.00 — the "thank you" page after placing an order.
export default function CheckoutSuccessPage() {
    const { t } = useT();
    useTitle(t('Order received'));
    const [params] = useSearchParams();
    const order = /^\d+$/.test(params.get('order') || '') ? params.get('order') : null;
    const totalRaw = params.get('total');
    const total = totalRaw && !Number.isNaN(Number(totalRaw)) ? money(totalRaw) : null;

    // Analytics: count the sale once (items come from the checkout page)
    const { state } = useLocation();
    useEffect(() => {
        if (order) purchase({ orderNumber: order, total: Number(totalRaw) || 0, items: state?.items });
    }, [order, totalRaw, state]);

    return (
        <div className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:px-6 tw:py-24 tw:text-center">
            <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('Thank you!')}</h1>
            <p className="tw:text-foreground/70">
                {order
                    ? (total ? t('Your order #{n} has been received for {total}.', { n: order, total }) : t('Your order #{n} has been received.', { n: order }))
                    : t('Your order has been received.')}{' '}
                {t("We'll contact you shortly to confirm delivery — pay by cash when it arrives.")}
            </p>
            <p className="tw:rounded-md tw:bg-accent-muted/20 tw:px-4 tw:py-3 tw:text-sm tw:text-foreground/70">
                {t('Each piece is handmade to order, so please allow 1–2 weeks for your order to be prepared.')}
            </p>

            <div className="tw:mt-2 tw:flex tw:flex-col tw:gap-3 tw:sm:flex-row">
                <Link to="/products" className="tw:rounded-full tw:border tw:border-accent-muted tw:px-6 tw:py-3 tw:text-sm tw:font-medium tw:text-foreground tw:transition tw:hover:border-accent tw:hover:text-accent">
                    {t('Continue shopping')}
                </Link>
                <a href={siteConfig.whatsappUrl} target="_blank" rel="noopener noreferrer" className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:text-sm tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90 tw:active:scale-95">
                    <MessageCircle className="tw:h-4 tw:w-4" />
                    {t('Message us on WhatsApp')}
                </a>
            </div>
        </div>
    );
}
