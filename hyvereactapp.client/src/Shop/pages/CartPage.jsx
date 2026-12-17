import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { cartSubtotal, useCartStore } from '../store/cart';
import { money } from '../lib/site';
import { useTitle } from '../lib/useTitle';
import { deliveryFeeFor, useShopConfig } from '../lib/shopConfig';
import { useT } from '../lib/i18n';

const MAX_QUANTITY = 99;

// /cart — what's in the bag. Prices here are only for showing; the server recalculates at checkout.
export default function CartPage() {
    const { t, pick } = useT();
    useTitle(t('Your cart'));
    const items = useCartStore((s) => s.items);
    const updateQuantity = useCartStore((s) => s.updateQuantity);
    const removeItem = useCartStore((s) => s.removeItem);
    const config = useShopConfig();

    if (items.length === 0) {
        return (
            <div className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:px-6 tw:py-24 tw:text-center">
                <h1 className="tw:font-serif tw:text-2xl tw:text-foreground">{t('Your cart is empty')}</h1>
                <Link to="/products" className="tw:text-accent tw:underline">{t('Browse the collection')}</Link>
            </div>
        );
    }

    return (
        <div className="tw:mx-auto tw:max-w-3xl tw:px-6 tw:py-10">
            <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('Your cart')}</h1>

            <ul className="tw:mt-8 tw:flex tw:flex-col tw:gap-6">
                {items.map((item) => { const name = pick(item, 'name'); return (
                    <li key={item.key} className="tw:flex tw:gap-4">
                        <Link to={`/products/${item.slug}`} className="tw:relative tw:h-20 tw:w-20 tw:shrink-0 tw:overflow-hidden tw:rounded-md tw:bg-surface">
                            {item.image && <img src={item.image} alt={name} className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover" />}
                        </Link>

                        <div className="tw:flex tw:flex-1 tw:flex-col tw:gap-1">
                            <div className="tw:flex tw:items-start tw:justify-between tw:gap-2">
                                <div>
                                    <Link to={`/products/${item.slug}`} className="tw:text-foreground tw:hover:text-accent">{name}</Link>
                                    {(item.variantLabel || item.colorLabel) && (
                                        <p className="tw:text-sm tw:text-foreground/60">{[item.variantLabel, pick(item, 'colorLabel')].filter(Boolean).join(' — ')}</p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => removeItem(item.key)}
                                    aria-label={t('Remove {name} from cart', { name })}
                                    className="tw:text-foreground/40 tw:transition tw:hover:text-accent"
                                >
                                    <Trash2 className="tw:h-4 tw:w-4" />
                                </button>
                            </div>

                            <div className="tw:flex tw:items-center tw:justify-between">
                                <div className="tw:flex tw:items-center tw:rounded-full tw:border tw:border-accent-muted">
                                    <button type="button" onClick={() => updateQuantity(item.key, item.quantity - 1)} className="tw:px-3 tw:py-1.5" aria-label={t('Decrease quantity of {name}', { name })}>
                                        <Minus className="tw:h-3.5 tw:w-3.5" />
                                    </button>
                                    <span className="tw:w-8 tw:text-center">{item.quantity}</span>
                                    <button
                                        type="button"
                                        onClick={() => updateQuantity(item.key, Math.min(MAX_QUANTITY, item.quantity + 1))}
                                        disabled={item.quantity >= MAX_QUANTITY}
                                        className="tw:px-3 tw:py-1.5 tw:disabled:opacity-40"
                                        aria-label={t('Increase quantity of {name}', { name })}
                                    >
                                        <Plus className="tw:h-3.5 tw:w-3.5" />
                                    </button>
                                </div>
                                <span className="tw:font-medium tw:text-accent" dir="ltr">{money(item.price * item.quantity)}</span>
                            </div>
                        </div>
                    </li>
                ); })}
            </ul>

            <div className="tw:mt-10 tw:flex tw:items-center tw:justify-between tw:border-t tw:border-accent-muted/40 tw:pt-6">
                <span className="tw:text-lg tw:text-foreground">{t('Subtotal')}</span>
                <span className="tw:text-lg tw:font-medium tw:text-accent" dir="ltr">{money(cartSubtotal(items))}</span>
            </div>

            <Link
                to="/checkout"
                className="tw:mt-6 tw:flex tw:items-center tw:justify-center tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:text-center tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90 tw:active:scale-95"
            >
                {t('Proceed to checkout')}
            </Link>
            <p className="tw:mt-3 tw:text-center tw:text-sm tw:text-foreground/50">
                {t('Cash on delivery — pay when your order arrives.')}{' '}
                {config && <DeliveryNote config={config} subtotal={cartSubtotal(items)} />}
            </p>
        </div>
    );
}

// "Delivery: $3 — free from $100 (add $12 more)" / "Free delivery."
function DeliveryNote({ config, subtotal }) {
    const { t } = useT();
    const fee = deliveryFeeFor(config, subtotal);
    const freeFrom = Number(config.freeDeliveryFrom) || 0;
    if (fee === 0) return <>{t('Free delivery.')}</>;
    if (freeFrom > 0) return <>{t('Delivery {fee} — free from {from} (add {more} more).', { fee: money(fee), from: money(freeFrom), more: money(freeFrom - subtotal) })}</>;
    return <>{t('Delivery {fee}.', { fee: money(fee) })}</>;
}
