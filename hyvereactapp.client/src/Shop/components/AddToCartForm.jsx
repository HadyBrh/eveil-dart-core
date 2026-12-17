import { useEffect, useRef, useState } from 'react';
import { cartKey, useCartStore } from '../store/cart';
import { small } from '../lib/images';
import { useT } from '../lib/i18n';

// Color / option pickers, quantity, and the "Add to cart" button on a product page.
export default function AddToCartForm({ product }) {
    const { t, pick } = useT();
    const variants = product.variants || [];
    const colors = product.colors || [];
    const hasVariants = variants.length > 0;
    const hasColors = colors.length > 0;

    const [variantId, setVariantId] = useState(null);
    const [colorId, setColorId] = useState(colors.length === 1 ? colors[0].colorId : null);   // only one color → pre-picked
    const [quantity, setQuantity] = useState(1);
    const [justAdded, setJustAdded] = useState(false);
    const timer = useRef(null);
    const addItem = useCartStore((s) => s.addItem);
    const cartItems = useCartStore((s) => s.items);

    useEffect(() => () => clearTimeout(timer.current), []);   // stop the timer if the page closes

    const variant = variants.find((v) => v.id === variantId) || null;
    const color = colors.find((c) => c.colorId === colorId) || null;

    // Counted stock (null = not counted): never offer more than what's left, minus what's already in the cart
    const left = hasVariants ? (variant?.left ?? null) : (product.left ?? null);
    const inCart = cartItems
        .filter((i) => i.productId === product.id && (i.variantId ?? null) === (variant?.id ?? null))
        .reduce((sum, i) => sum + i.quantity, 0);
    const maxQty = left == null ? 99 : Math.min(99, Math.max(0, left - inCart));
    const qty = Math.min(quantity, Math.max(1, maxQty));
    const allInCart = left != null && left > 0 && maxQty === 0;

    const canAdd = product.inStock
        && (!hasVariants || (variant && variant.inStock))
        && (!hasColors || (color && color.inStock))
        && maxQty >= 1;

    const handleAdd = () => {
        if (!canAdd) return;
        addItem({
            key: cartKey(product.id, variant?.id, color?.colorId),
            productId: product.id,
            variantId: variant?.id ?? null,
            colorId: color?.colorId ?? null,
            slug: product.slug,
            name: product.name,
            nameAr: product.nameAr || null,
            price: product.price,
            image: small(product.images?.[0]?.url) ?? null,
            variantLabel: variant?.label ?? null,
            colorLabel: color?.name ?? null,
            colorLabelAr: color?.nameAr ?? null,
        }, qty);
        setQuantity(1);
        setJustAdded(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setJustAdded(false), 2000);
    };

    if (!product.inStock) {
        return <p className="tw:rounded-md tw:bg-accent-muted/30 tw:px-4 tw:py-3 tw:text-sm tw:text-foreground/70">{t('Currently out of stock.')}</p>;
    }

    const label = justAdded ? t('Added!')
        : allInCart ? t('All available pieces are in your cart')
        : hasColors && !color ? t('Select a color')
            : hasVariants && !variant ? t('Select an option')
                : t('Add to cart');

    return (
        <div className="tw:flex tw:flex-col tw:gap-4">
            {hasColors && (
                <fieldset className="tw:flex tw:flex-col tw:gap-2">
                    <legend className="tw:mb-2 tw:text-sm tw:font-medium">{t('Choose a color')}</legend>
                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                        {colors.map((c) => (
                            <button
                                key={c.colorId}
                                type="button"
                                disabled={!c.inStock}
                                onClick={() => setColorId(c.colorId)}
                                title={pick(c, 'name')}
                                className={`tw:flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:px-3 tw:py-1.5 tw:text-sm tw:transition-all ${colorId === c.colorId ? 'tw:border-accent tw:bg-accent/10' : 'tw:border-accent-muted'} ${!c.inStock ? 'tw:cursor-not-allowed tw:opacity-40' : 'tw:hover:scale-105 tw:hover:border-accent tw:active:scale-95'}`}
                            >
                                <span className="tw:h-4 tw:w-4 tw:rounded-full tw:border tw:border-accent-muted/40" style={{ backgroundColor: c.hex }} />
                                {pick(c, 'name')}
                                {!c.inStock && ` (${t('out of stock')})`}
                            </button>
                        ))}
                    </div>
                </fieldset>
            )}

            {hasVariants && (
                <fieldset className="tw:flex tw:flex-col tw:gap-2">
                    <legend className="tw:mb-2 tw:text-sm tw:font-medium">{t('Choose an option')}</legend>
                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                        {variants.map((v) => (
                            <button
                                key={v.id}
                                type="button"
                                disabled={!v.inStock}
                                onClick={() => setVariantId(v.id)}
                                className={`tw:rounded-full tw:border tw:px-4 tw:py-2 tw:text-sm tw:transition-all ${variantId === v.id ? 'tw:border-accent tw:bg-accent tw:text-white' : 'tw:border-accent-muted'} ${!v.inStock ? 'tw:cursor-not-allowed tw:opacity-40' : 'tw:hover:scale-105 tw:hover:border-accent tw:active:scale-95'}`}
                            >
                                {v.label}
                                {!v.inStock && ` (${t('out of stock')})`}
                            </button>
                        ))}
                    </div>
                </fieldset>
            )}

            <div className="tw:flex tw:items-center tw:gap-3">
                <span className="tw:text-sm tw:font-medium">{t('Quantity')}</span>
                <div className="tw:flex tw:items-center tw:rounded-full tw:border tw:border-accent-muted">
                    <button type="button" onClick={() => setQuantity(Math.max(1, qty - 1))} className="tw:px-3 tw:py-1 tw:text-lg" aria-label={t('Decrease quantity')}>&minus;</button>
                    <span className="tw:w-8 tw:text-center" aria-live="polite">{qty}</span>
                    <button type="button" onClick={() => setQuantity(Math.min(maxQty, qty + 1))} disabled={qty >= maxQty} className="tw:px-3 tw:py-1 tw:text-lg tw:disabled:opacity-30" aria-label={t('Increase quantity')}>+</button>
                </div>
                {left != null && left > 0 && left <= 5 && (
                    <span className="tw:text-sm tw:font-medium tw:text-accent">{t('Only {n} left', { n: left })}</span>
                )}
            </div>

            <button
                type="button"
                disabled={!canAdd}
                onClick={handleAdd}
                className="tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:text-center tw:font-medium tw:text-white tw:transition-all tw:hover:bg-accent/90 tw:active:scale-95 tw:disabled:cursor-not-allowed tw:disabled:opacity-40 tw:disabled:active:scale-100"
            >
                <span key={justAdded ? 'added' : 'idle'} className={justAdded ? 'tw:inline-block tw:animate-bump' : 'tw:inline-block'}>{label}</span>
            </button>
        </div>
    );
}
