import { useParams } from 'react-router-dom';
import { Clock, MessageCircle } from 'lucide-react';
import AddToCartForm from '../components/AddToCartForm';
import ProductGallery from '../components/ProductGallery';
import LoadingIndicator from '../components/LoadingIndicator';
import Reviews from '../components/Reviews';
import RelatedProducts from '../components/RelatedProducts';
import Stars from '../components/Stars';
import WishlistButton from '../components/WishlistButton';
import NotFoundPage from './NotFoundPage';
import { money, productWhatsAppUrl } from '../lib/site';
import { storeApi, useApi } from '../lib/api';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

// /products/:slug — one product, its reviews, and "You may also like".
export default function ProductDetailPage() {
    const { slug } = useParams();
    const { t, pick } = useT();
    const { data: product, loading, error } = useApi(() => storeApi.product(slug), slug);
    const { data: rating } = useApi(() => storeApi.reviews(slug).catch(() => null), `r:${slug}`);
    useTitle(product ? pick(product, 'name') : null);

    if (loading) return <LoadingIndicator />;
    if (error?.response?.status === 404) {
        return <NotFoundPage title={t("We couldn't find that product")} message={t('It may have been removed or the link may be out of date.')} />;
    }
    if (error || !product) {
        return <NotFoundPage title={t('Something went wrong')} message={t('Please refresh the page, or try again in a moment.')} />;
    }

    const name = pick(product, 'name');
    const description = pick(product, 'description');
    const onSale = product.compareAtPrice != null && product.compareAtPrice > product.price;
    const dims = [
        product.heightCm ? `${t('H')} ${product.heightCm}${t('cm')}` : null,
        product.widthCm ? `${t('W')} ${product.widthCm}${t('cm')}` : null,
        product.depthCm ? `${t('D')} ${product.depthCm}${t('cm')}` : null,
    ].filter(Boolean);

    return (
        <>
            <div className="tw:mx-auto tw:grid tw:max-w-5xl tw:gap-8 tw:px-6 tw:py-10 tw:md:grid-cols-2 tw:md:gap-12">
                <ProductGallery images={product.images} name={name} />

                <div className="tw:flex tw:flex-col tw:gap-6">
                    <div>
                        {product.category && <p className="tw:text-sm tw:uppercase tw:tracking-wide tw:text-foreground/60">{pick(product.category, 'name')}</p>}
                        <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{name}</h1>
                        {rating?.count > 0 && (
                            <a href="#reviews" className="tw:mt-2 tw:inline-flex tw:items-center tw:gap-2 tw:text-sm tw:text-foreground/60 tw:hover:text-accent">
                                <Stars value={rating.average} className="tw:h-3.5 tw:w-3.5" />
                                {rating.count === 1 ? t('1 review') : t('{n} reviews', { n: rating.count })}
                            </a>
                        )}
                    </div>

                    <div className="tw:flex tw:items-baseline tw:gap-3">
                        <span className="tw:text-2xl tw:font-medium tw:text-accent">{money(product.price)}</span>
                        {onSale && <span className="tw:text-lg tw:text-foreground/50 tw:line-through">{money(product.compareAtPrice)}</span>}
                    </div>

                    <p className="tw:flex tw:items-center tw:gap-1.5 tw:text-sm tw:text-foreground/60">
                        <Clock className="tw:h-4 tw:w-4" />
                        {t('Handmade to order — please allow 1–2 weeks before delivery')}
                    </p>

                    {description && <p className="tw:whitespace-pre-line tw:text-foreground/80">{description}</p>}

                    {dims.length > 0 && (
                        <dl className="tw:flex tw:items-center tw:gap-2 tw:text-sm">
                            <dt className="tw:text-foreground/60">{t('Dimensions:')}</dt>
                            <dd className="tw:text-foreground" dir="ltr">{dims.join(' × ')}</dd>
                        </dl>
                    )}

                    <AddToCartForm product={product} />

                    <div className="tw:flex tw:flex-wrap tw:gap-3">
                        <WishlistButton product={product} variant="inline" />
                        <a
                            href={productWhatsAppUrl(product)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:rounded-full tw:border tw:border-accent-muted tw:px-5 tw:py-2.5 tw:text-sm tw:font-medium tw:text-foreground tw:transition-all tw:hover:scale-105 tw:hover:border-accent tw:hover:text-accent tw:active:scale-95"
                        >
                            <MessageCircle className="tw:h-4 tw:w-4" />
                            {t('Ask about this item on WhatsApp')}
                        </a>
                    </div>
                </div>
            </div>

            <Reviews product={product} data={rating || { average: 0, count: 0, stars: [], items: [] }} />
            <RelatedProducts slug={product.slug} />
        </>
    );
}
