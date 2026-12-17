import { Link } from 'react-router-dom';
import { money } from '../lib/site';
import { useT } from '../lib/i18n';

// Shopper-friendly wording for the order states the server sends (English → t() for Arabic).
const STATUS_LABELS = {
    Pending: 'Order received',
    Confirmed: 'Confirmed',
    Preparing: 'Being made',
    Shipped: 'Out for delivery',
    Delivered: 'Delivered',
    Cancelled: 'Cancelled',
};
const PAYMENT_LABELS = {
    Unpaid: 'Not paid yet',
    AwaitingConfirmation: 'Payment being confirmed',
    Paid: 'Paid',
    Refunded: 'Refunded',
};
const STEPS = ['Pending', 'Confirmed', 'Preparing', 'Shipped', 'Delivered'];

// One order: number, date, progress bar, items and totals. Used by "My account" and "Track order".
export default function OrderCard({ order }) {
    const { t } = useT();
    const cancelled = order.status === 'Cancelled';
    const step = STEPS.indexOf(order.status);
    const status = (s) => (STATUS_LABELS[s] ? t(STATUS_LABELS[s]) : s);
    const payment = PAYMENT_LABELS[order.paymentStatus] ? t(PAYMENT_LABELS[order.paymentStatus]) : order.paymentStatus;

    return (
        <div className="tw:rounded-lg tw:border tw:border-accent-muted/40 tw:bg-surface tw:p-5">
            <div className="tw:flex tw:items-baseline tw:justify-between tw:gap-3">
                <p className="tw:font-serif tw:text-lg tw:text-foreground">{t('Order #{n}', { n: order.orderNumber })}</p>
                <span className="tw:text-sm tw:text-foreground/50" dir="ltr">{order.dateCreated}</span>
            </div>

            <p className={`tw:mt-1 tw:text-sm tw:font-medium ${cancelled ? 'tw:text-red-700' : 'tw:text-accent'}`}>
                {status(order.status)}
            </p>
            <p className="tw:text-sm tw:text-foreground/60">{t('Payment: {status}', { status: payment })}</p>

            {!cancelled && step >= 0 && (
                <div className="tw:mt-3 tw:flex tw:gap-1" aria-label={t('Step {n} of {total}', { n: step + 1, total: STEPS.length })}>
                    {STEPS.map((s, i) => (
                        <span key={s} title={status(s)} className={`tw:h-1.5 tw:flex-1 tw:rounded-full ${i <= step ? 'tw:bg-accent' : 'tw:bg-accent-muted/40'}`} />
                    ))}
                </div>
            )}

            <ul className="tw:mt-4 tw:flex tw:flex-col tw:gap-1 tw:border-t tw:border-accent-muted/40 tw:pt-3 tw:text-sm tw:text-foreground/70">
                {(order.items || []).map((item, i) => (
                    <li key={i} className="tw:flex tw:justify-between tw:gap-3">
                        <span>
                            {item.quantity} ×{' '}
                            {item.productSlug
                                ? <Link to={`/products/${item.productSlug}`} className="tw:hover:text-accent">{item.productName}</Link>
                                : item.productName}
                            {item.variantLabel ? ` (${item.variantLabel})` : ''}
                            {item.colorLabel ? ` — ${item.colorLabel}` : ''}
                        </span>
                        <span className="tw:shrink-0" dir="ltr">{money(item.lineTotal)}</span>
                    </li>
                ))}
            </ul>

            <div className="tw:mt-3 tw:flex tw:flex-col tw:gap-1 tw:border-t tw:border-accent-muted/40 tw:pt-3 tw:text-sm">
                {order.discount > 0 && (
                    <div className="tw:flex tw:justify-between tw:text-foreground/70">
                        <span>{t('Discount')}{order.promoCode ? ` (${order.promoCode})` : ''}</span>
                        <span dir="ltr">-{money(order.discount)}</span>
                    </div>
                )}
                <div className="tw:flex tw:justify-between tw:font-medium tw:text-foreground">
                    <span>{t('Total')}</span>
                    <span className="tw:text-accent" dir="ltr">{money(order.total)}</span>
                </div>
            </div>
        </div>
    );
}
