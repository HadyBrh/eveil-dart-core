import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { money } from '../lib/site';
import { cartKey, useCartStore } from '../store/cart';
import { small } from '../lib/images';
import { useT } from '../lib/i18n';
import Stars from './Stars';
import WishlistButton from './WishlistButton';

/*
  One product tile: square photo (2nd photo on hover), heart, name, stars, price and a round "+" button.
  "+" adds the piece straight to the cart when there's nothing to choose (no options, no colors);
  otherwise it opens the product page so the shopper can pick.
*/
export default function ProductCard({ product }) {
    const navigate = useNavigate();
    const { t, pick } = useT();
    const name = pick(product, 'name');
    const addItem = useCartStore((s) => s.addItem);
    const [added, setAdded] = useState(false);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    const [image, hoverImage] = product.images || [];
    const onSale = product.compareAtPrice != null && product.compareAtPrice > product.price;
    const href = `/products/${product.slug}`;
    const quickAdd = product.inStock && !product.hasVariants && !(product.colors?.length > 0);

    const onPlus = () => {
        if (!quickAdd) { navigate(href); return; }
        addItem({
            key: cartKey(product.id, null, null),
            productId: product.id,
            variantId: null,
            colorId: null,
            slug: product.slug,
            name: product.name,
            nameAr: product.nameAr || null,
            price: product.price,
            image: small(image?.url) || null,
            variantLabel: null,
            colorLabel: null,
        });
        setAdded(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setAdded(false), 1400);
    };

    return (
        <div className="tw:group tw:flex tw:flex-col tw:gap-4">
            <div className="tw:relative">
                <Link to={href} className="tw:relative tw:block tw:aspect-square tw:w-full tw:overflow-hidden tw:bg-sand">
                    {image ? (
                        <>
                            <img
                                src={small(image.url)}
                                alt={image.alt || name}
                                loading="lazy"
                                className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover tw:transition-transform tw:duration-700 tw:ease-out tw:group-hover:scale-[1.04]"
                            />
                            {hoverImage && (
                                <img
                                    src={small(hoverImage.url)}
                                    alt=""
                                    loading="lazy"
                                    className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover tw:opacity-0 tw:transition-opacity tw:duration-700 tw:group-hover:opacity-100"
                                />
                            )}
                        </>
                    ) : (
                        <div className="tw:flex tw:h-full tw:items-center tw:justify-center tw:text-sm tw:text-foreground/40">{t('No photo yet')}</div>
                    )}

                    {!product.inStock && (
                        <span className="tw:absolute tw:start-3 tw:top-3 tw:bg-background tw:px-2.5 tw:py-1 tw:text-[11px] tw:font-medium tw:uppercase tw:tracking-[0.12em] tw:text-foreground/70">{t('Sold out')}</span>
                    )}
                    {onSale && product.inStock && (
                        <span className="tw:absolute tw:start-3 tw:top-3 tw:bg-accent tw:px-2.5 tw:py-1 tw:text-[11px] tw:font-medium tw:uppercase tw:tracking-[0.12em] tw:text-white">{t('Sale')}</span>
                    )}
                </Link>
                <WishlistButton product={product} className="tw:absolute tw:end-3 tw:top-3" />
            </div>

            <div className="tw:flex tw:items-start tw:justify-between tw:gap-3">
                <Link to={href} className="tw:min-w-0">
                    <h3 className="tw:font-serif tw:text-lg tw:leading-snug tw:text-foreground tw:transition-colors tw:group-hover:text-accent tw:md:text-xl">{name}</h3>
                    {product.reviewCount > 0 && (
                        <span className="tw:mt-1 tw:flex tw:items-center tw:gap-1.5 tw:text-xs tw:text-foreground/55">
                            <Stars value={product.rating} className="tw:h-3 tw:w-3" label={t('{n} out of 5 stars', { n: product.rating })} />
                            ({product.reviewCount})
                        </span>
                    )}
                    <div className="tw:mt-1 tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1">
                        <span className="tw:text-[15px] tw:text-foreground/75">{money(product.price)}</span>
                        {onSale && <span className="tw:text-sm tw:text-foreground/40 tw:line-through">{money(product.compareAtPrice)}</span>}
                        {product.colors?.length > 0 && (
                            <span className="tw:flex tw:items-center tw:gap-1">
                                {product.colors.slice(0, 4).map((c) => (
                                    <span key={c.colorId} title={pick(c, 'name')} className="tw:h-2.5 tw:w-2.5 tw:rounded-full tw:ring-1 tw:ring-foreground/15" style={{ backgroundColor: c.hex }} />
                                ))}
                            </span>
                        )}
                    </div>
                </Link>

                <button
                    type="button"
                    onClick={onPlus}
                    disabled={!product.inStock}
                    aria-label={quickAdd ? t('Add {name} to cart', { name }) : t('Choose options for {name}', { name })}
                    title={quickAdd ? t('Add to cart') : t('Choose options')}
                    className={`tw:flex tw:h-10 tw:w-10 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:border tw:transition-all tw:duration-300 tw:active:scale-90 tw:disabled:cursor-not-allowed tw:disabled:opacity-30 ${added ? 'tw:border-forest tw:bg-forest tw:text-cream' : 'tw:border-foreground/25 tw:text-foreground tw:hover:border-accent tw:hover:bg-accent tw:hover:text-white'}`}
                >
                    {added ? <Check className="tw:h-4 tw:w-4" /> : <Plus className="tw:h-4 tw:w-4" />}
                </button>
            </div>
        </div>
    );
}
