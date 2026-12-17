import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useUser } from '../../Context/UserContext';
import { fieldErrorsOf } from '../../Services/ApiService';
import LoadingIndicator from '../components/LoadingIndicator';
import { cartSubtotal, useCartStore } from '../store/cart';
import { money } from '../lib/site';
import { errorMessage, storeApi } from '../lib/api';
import { useTitle } from '../lib/useTitle';
import { deliveryFeeFor, useShopConfig } from '../lib/shopConfig';
import { useT } from '../lib/i18n';

const inputClass = 'tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:outline-none tw:focus:border-accent';

// /checkout — placing an order needs an account (so customers can see "My orders" later).
export default function CheckoutPage() {
    const { t } = useT();
    useTitle(t('Checkout'));
    const items = useCartStore((s) => s.items);
    const { user, loadingUser } = useUser();

    let body;
    if (items.length === 0) {
        body = (
            <div className="tw:mt-10 tw:flex tw:flex-col tw:items-center tw:gap-4 tw:text-center">
                <p className="tw:text-foreground/70">{t('Your cart is empty.')}</p>
                <Link to="/products" className="tw:text-accent tw:underline">{t('Browse the collection')}</Link>
            </div>
        );
    } else if (loadingUser) {
        body = <LoadingIndicator />;
    } else if (!user) {
        const next = encodeURIComponent('/checkout');
        body = (
            <div className="tw:mx-auto tw:mt-10 tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:rounded-lg tw:bg-surface tw:p-8 tw:text-center">
                <p className="tw:font-serif tw:text-xl tw:text-foreground">{t('Sign in to place your order')}</p>
                <p className="tw:text-sm tw:text-foreground/70">
                    {t("An account lets you follow your orders. Your cart is saved — you'll come straight back here.")}
                </p>
                <div className="tw:flex tw:flex-col tw:gap-3 tw:sm:flex-row">
                    <Link to={`/account/login?next=${next}`} className="tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:text-sm tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90 tw:active:scale-95">
                        {t('Sign in')}
                    </Link>
                    <Link to={`/account/signup?next=${next}`} className="tw:rounded-full tw:border tw:border-accent-muted tw:px-6 tw:py-3 tw:text-sm tw:font-medium tw:text-foreground tw:transition tw:hover:border-accent tw:hover:text-accent">
                        {t('Create an account')}
                    </Link>
                </div>
            </div>
        );
    } else {
        body = <CheckoutForm user={user} items={items} />;
    }

    return (
        <div className="tw:mx-auto tw:max-w-4xl tw:px-6 tw:py-10">
            <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('Checkout')}</h1>
            {body}
        </div>
    );
}

function Field({ id, label, error, children }) {
    return (
        <div className="tw:flex tw:flex-col tw:gap-1">
            <label htmlFor={id} className="tw:text-sm tw:font-medium">{label}</label>
            {children}
            {error && <p className="tw:text-sm tw:text-red-700">{error}</p>}
        </div>
    );
}

function CheckoutForm({ user, items }) {
    const navigate = useNavigate();
    const { t, pick } = useT();
    const clearCart = useCartStore((s) => s.clear);

    // Name and phone start from the account (the customer can change them for this order).
    const [form, setForm] = useState({
        customerName: user.fullName || [user.firstName, user.lastName].filter(Boolean).join(' '),
        customerPhone: user.phoneNumberWithCode || user.phoneNumber || '',
        deliveryArea: '',
        deliveryAddress: '',
        deliveryNotes: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({});

    const [promoInput, setPromoInput] = useState('');
    const [promoChecking, setPromoChecking] = useState(false);
    const [promoError, setPromoError] = useState(null);
    const [promo, setPromo] = useState(null);          // { code, discount, subtotal }

    const subtotal = cartSubtotal(items);
    // A discount worked out for a different cart total doesn't count any more.
    const applied = promo && promo.subtotal === subtotal ? promo : null;
    const discount = applied?.discount ?? 0;
    const config = useShopConfig();
    const deliveryFee = deliveryFeeFor(config, subtotal - discount);
    const total = Math.max(0, subtotal - discount) + deliveryFee;

    const update = (key) => (e) => {
        const value = e.target.value;
        setForm((f) => ({ ...f, [key]: value }));
        setFieldErrors((fe) => ({ ...fe, [key]: undefined }));
    };

    const applyPromo = async () => {
        if (!promoInput.trim()) return;
        setPromoChecking(true);
        setPromoError(null);
        try {
            const data = await storeApi.applyPromo(promoInput.trim(), subtotal);
            setPromo({ code: data.code, discount: data.discount, subtotal });
        } catch (err) {
            setPromo(null);
            setPromoError(errorMessage(err, "That promo code isn't valid."));
        } finally {
            setPromoChecking(false);
        }
    };

    const removePromo = () => {
        setPromo(null);
        setPromoInput('');
        setPromoError(null);
    };

    const submit = async (e) => {
        e.preventDefault();
        setError(null);
        setFieldErrors({});
        setSubmitting(true);
        try {
            const data = await storeApi.placeOrder({
                ...form,
                promoCode: applied?.code || null,
                items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, colorId: i.colorId, quantity: i.quantity })),
            });
            navigate(`/checkout/success?order=${data.orderNumber}&total=${Number(data.total).toFixed(2)}`, {
                replace: true,
                // for the analytics "purchase" event on the thank-you page (the cart is emptied below)
                state: { items: items.map((i) => ({ name: i.name, variantLabel: i.variantLabel, price: i.price, quantity: i.quantity })) },
            });
            clearCart();
        } catch (err) {
            const fe = fieldErrorsOf(err?.response?.data);
            // the server's messages are in English → Arabic when we have them
            const translated = Object.fromEntries(Object.entries(fe || {}).map(([k, v]) => [k, t(v)]));
            if (translated.promoCode) { setPromo(null); setPromoError(translated.promoCode); }
            setFieldErrors(translated);
            setError(errorMessage(err));
            setSubmitting(false);
        }
    };

    return (
        <div className="tw:mt-8 tw:grid tw:gap-10 tw:md:grid-cols-[1.5fr_1fr]">
            <form onSubmit={submit} className="tw:flex tw:flex-col tw:gap-5">
                <Field id="customerName" label={t('Full name')} error={fieldErrors.customerName}>
                    <input id="customerName" required autoComplete="name" value={form.customerName} onChange={update('customerName')} className={inputClass} />
                </Field>
                <Field id="customerPhone" label={t('Phone number')} error={fieldErrors.customerPhone}>
                    <input id="customerPhone" type="tel" required autoComplete="tel" value={form.customerPhone} onChange={update('customerPhone')} dir="ltr" className={`${inputClass} tw:text-start`} />
                </Field>
                <Field id="deliveryArea" label={t('Area / city')} error={fieldErrors.deliveryArea}>
                    <input id="deliveryArea" required placeholder={t('e.g. Achrafieh, Beirut')} value={form.deliveryArea} onChange={update('deliveryArea')} className={inputClass} />
                </Field>
                <Field id="deliveryAddress" label={t('Delivery address')} error={fieldErrors.deliveryAddress}>
                    <textarea id="deliveryAddress" required rows={3} placeholder={t('Building, floor, and the nearest landmark')} value={form.deliveryAddress} onChange={update('deliveryAddress')} className={inputClass} />
                </Field>
                <Field id="deliveryNotes" label={t('Delivery notes (optional)')}>
                    <textarea id="deliveryNotes" rows={2} value={form.deliveryNotes} onChange={update('deliveryNotes')} className={inputClass} />
                </Field>

                {user.email && (
                    <p className="tw:text-sm tw:text-foreground/60">
                        {t('Order updates will be sent to')} <span className="tw:font-medium tw:text-foreground" dir="ltr">{user.email}</span>.
                    </p>
                )}

                <div>
                    <p className="tw:text-sm tw:font-medium">{t('Payment method')}</p>
                    <p className="tw:mt-1 tw:rounded-md tw:bg-accent-muted/20 tw:px-3 tw:py-2 tw:text-sm tw:text-foreground/70">
                        {t('Cash on delivery — pay when your order arrives.')}
                    </p>
                </div>

                <p className="tw:text-sm tw:text-foreground/60">
                    {t('Each piece is handmade to order — please allow 1–2 weeks for your order to be prepared before delivery.')}
                </p>

                {error && <p className="tw:rounded-md tw:bg-red-50 tw:px-3 tw:py-2 tw:text-sm tw:text-red-700">{error}</p>}

                <button
                    type="submit"
                    disabled={submitting}
                    className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:font-medium tw:text-white tw:transition-all tw:hover:bg-accent/90 tw:active:scale-95 tw:disabled:cursor-not-allowed tw:disabled:opacity-50"
                >
                    {submitting && <span className="tw:h-4 tw:w-4 tw:animate-spin tw:rounded-full tw:border-2 tw:border-white/30 tw:border-t-white" />}
                    {submitting ? t('Placing order…') : t('Place order')}
                </button>
            </form>

            <div className="tw:h-fit tw:rounded-lg tw:bg-surface tw:p-6">
                <h2 className="tw:font-serif tw:text-lg tw:text-foreground">{t('Order summary')}</h2>
                <ul className="tw:mt-4 tw:flex tw:flex-col tw:gap-3">
                    {items.map((item) => (
                        <li key={item.key} className="tw:flex tw:justify-between tw:gap-3 tw:text-sm">
                            <span className="tw:text-foreground/80">
                                {item.quantity} × {pick(item, 'name')}
                                {item.variantLabel ? ` (${item.variantLabel})` : ''}
                                {item.colorLabel ? ` — ${pick(item, 'colorLabel')}` : ''}
                            </span>
                            <span className="tw:shrink-0 tw:text-foreground" dir="ltr">{money(item.price * item.quantity)}</span>
                        </li>
                    ))}
                </ul>

                <div className="tw:mt-4 tw:border-t tw:border-accent-muted/40 tw:pt-4">
                    {applied ? (
                        <div className="tw:flex tw:items-center tw:justify-between tw:text-sm">
                            <span className="tw:text-foreground/70">{t('Promo code applied:')} <span className="tw:font-medium" dir="ltr">{applied.code}</span></span>
                            <button type="button" onClick={removePromo} className="tw:text-accent tw:hover:underline">{t('Remove')}</button>
                        </div>
                    ) : (
                        <div className="tw:flex tw:gap-2">
                            <input
                                value={promoInput}
                                onChange={(e) => setPromoInput(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } }}
                                placeholder={t('Promo code')}
                                className="tw:min-w-0 tw:flex-1 tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:text-sm tw:uppercase tw:outline-none tw:focus:border-accent"
                            />
                            <button
                                type="button"
                                onClick={applyPromo}
                                disabled={promoChecking || !promoInput.trim()}
                                className="tw:rounded-md tw:border tw:border-accent-muted tw:px-4 tw:py-2 tw:text-sm tw:font-medium tw:text-foreground tw:transition-all tw:hover:border-accent tw:hover:text-accent tw:active:scale-95 tw:disabled:cursor-not-allowed tw:disabled:opacity-50"
                            >
                                {promoChecking ? t('Checking…') : t('Apply')}
                            </button>
                        </div>
                    )}
                    {promoError && <p className="tw:mt-2 tw:text-sm tw:text-red-700">{promoError}</p>}
                </div>

                <div className="tw:mt-4 tw:flex tw:flex-col tw:gap-1 tw:border-t tw:border-accent-muted/40 tw:pt-4 tw:text-sm">
                    <div className="tw:flex tw:justify-between tw:text-foreground/70">
                        <span>{t('Subtotal')}</span>
                        <span dir="ltr">{money(subtotal)}</span>
                    </div>
                    {applied && (
                        <div className="tw:flex tw:justify-between tw:text-accent">
                            <span>{t('Discount')}</span>
                            <span dir="ltr">-{money(discount)}</span>
                        </div>
                    )}
                    <div className="tw:flex tw:justify-between tw:text-foreground/70">
                        <span>{t('Delivery')}</span>
                        <span dir="ltr">{config ? (deliveryFee > 0 ? money(deliveryFee) : t('Free')) : '…'}</span>
                    </div>
                    <div className="tw:mt-1 tw:flex tw:justify-between tw:text-base tw:font-medium tw:text-foreground">
                        <span>{t('Total')}</span>
                        <span className="tw:text-accent" dir="ltr">{money(total)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
