import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import LoadingIndicator from '../components/LoadingIndicator';
import { useApi } from '../lib/api';
import axios from 'axios';
import { useWishlistStore } from '../store/wishlist';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

const load = (ids) => (ids.length === 0
    ? Promise.resolve([])
    : axios.get('/api/Store/ProductsByIds', { params: { ids }, paramsSerializer: { indexes: null } }).then((r) => r.data));

// /wishlist — pieces saved with the heart (kept in this browser).
export default function WishlistPage() {
    const { t } = useT();
    useTitle(t('Wishlist'));
    const ids = useWishlistStore((s) => s.ids);
    const key = ids.join(',');
    const { data, loading } = useApi(() => load(ids), key);

    // Pieces that were removed from the shop simply don't come back from the server.
    const products = (data || []).filter((p) => ids.includes(p.id));

    return (
        <div className="tw:mx-auto tw:w-full tw:max-w-7xl tw:px-5 tw:py-12 tw:md:px-10 tw:md:py-16">
            <h1 className="tw:mb-2 tw:font-serif tw:text-4xl tw:font-light tw:tracking-tight tw:text-foreground tw:md:text-5xl">{t('Wishlist')}</h1>
            <p className="tw:mb-10 tw:text-foreground/60">{t('Pieces you saved for later. They stay here on this device.')}</p>

            {loading && ids.length > 0 && !data ? (
                <LoadingIndicator />
            ) : products.length === 0 ? (
                <div className="tw:flex tw:flex-col tw:items-center tw:gap-4 tw:rounded-lg tw:bg-sand tw:px-6 tw:py-16 tw:text-center">
                    <Heart className="tw:h-8 tw:w-8 tw:text-accent" />
                    <p className="tw:font-serif tw:text-2xl tw:text-foreground">{t('Nothing saved yet')}</p>
                    <p className="tw:max-w-sm tw:text-foreground/60">{t('Tap the heart on any piece to keep it here for later.')}</p>
                    <Link to="/products" className="tw:mt-2 tw:rounded-full tw:bg-accent tw:px-6 tw:py-3 tw:text-sm tw:font-medium tw:text-white tw:transition tw:hover:bg-accent/90">
                        {t('Browse the shop')}
                    </Link>
                </div>
            ) : (
                <div className="tw:grid tw:grid-cols-2 tw:gap-x-4 tw:gap-y-12 tw:sm:gap-x-6 tw:lg:grid-cols-3 tw:lg:gap-x-8 tw:lg:gap-y-16">
                    {products.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
            )}
        </div>
    );
}
