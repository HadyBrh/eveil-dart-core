import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import LoadingIndicator from '../components/LoadingIndicator';
import { storeApi, useApi } from '../lib/api';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

const SORTS = [
    { value: 'newest', label: 'Newest' },
    { value: 'price-asc', label: 'Price: low to high' },
    { value: 'price-desc', label: 'Price: high to low' },
];

// The filters live in the address bar (?category=vases&minPrice=10...), so a filtered
// page can be bookmarked or shared, and the Back button works.
export default function ProductsPage() {
    const { t, pick } = useT();
    useTitle(t('Shop'));
    const [params, setParams] = useSearchParams();
    const category = params.get('category') || '';
    const color = params.get('color') || '';
    const minPrice = params.get('minPrice') || '';
    const maxPrice = params.get('maxPrice') || '';
    const onSale = params.get('onSale') === '1';
    const sort = params.get('sort') || 'newest';

    const { data: catalog } = useApi(() => storeApi.catalog(), 'catalog');
    const query = params.toString();
    const { data: products, loading } = useApi(() => storeApi.products({
        category: category || undefined,
        color: color || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        onSale: onSale || undefined,
        sort,
    }), query);

    const activeFilterCount = [category, color, minPrice || maxPrice, onSale].filter(Boolean).length;
    const categories = catalog?.categories || [];
    const colors = catalog?.colors || [];

    // Form → address bar (empty fields are left out)
    const applyFilters = (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const next = new URLSearchParams();
        for (const key of ['category', 'color', 'minPrice', 'maxPrice', 'onSale']) {
            const v = form.get(key)?.toString().trim();
            if (v) next.set(key, v);
        }
        if (sort !== 'newest') next.set('sort', sort);
        setParams(next);
    };

    const changeSort = (value) => {
        const next = new URLSearchParams(params);
        if (value === 'newest') next.delete('sort'); else next.set('sort', value);
        setParams(next);
    };

    return (
        <div className="tw:mx-auto tw:max-w-7xl tw:px-5 tw:py-12 tw:md:px-10 tw:md:py-16">
            <h1 className="tw:font-serif tw:text-5xl tw:font-light tw:tracking-tight tw:text-foreground tw:md:text-6xl">{t('Shop')}</h1>

            <details className="tw:group tw:mt-6 tw:rounded-lg tw:border tw:border-accent-muted/40">
                <summary className="tw:flex tw:cursor-pointer tw:list-none tw:items-center tw:justify-between tw:px-4 tw:py-3 tw:marker:content-none tw:[&::-webkit-details-marker]:hidden">
                    <span className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:font-medium tw:text-foreground">
                        <SlidersHorizontal className="tw:h-4 tw:w-4" />
                        {t('Filters')}
                        {activeFilterCount > 0 && <span className="tw:rounded-full tw:bg-accent tw:px-2 tw:py-0.5 tw:text-xs tw:font-medium tw:text-white">{activeFilterCount}</span>}
                    </span>
                    <ChevronDown className="tw:h-4 tw:w-4 tw:text-foreground/60 tw:transition-transform tw:group-open:rotate-180" />
                </summary>

                {/* key → the form resets to the address-bar values after "Clear" / Back */}
                <form key={query} onSubmit={applyFilters} className="tw:flex tw:flex-col tw:gap-5 tw:border-t tw:border-accent-muted/40 tw:p-4">
                    <div className="tw:grid tw:gap-4 tw:sm:grid-cols-2 tw:md:grid-cols-4">
                        <div className="tw:flex tw:flex-col tw:gap-1">
                            <label htmlFor="category" className="tw:text-xs tw:font-medium tw:text-foreground/60">{t('Category')}</label>
                            <select id="category" name="category" defaultValue={category} className="tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:text-sm">
                                <option value="">{t('All categories')}</option>
                                {categories.map((c) => <option key={c.slug} value={c.slug}>{pick(c, 'name')}</option>)}
                            </select>
                        </div>
                        <div className="tw:flex tw:flex-col tw:gap-1">
                            <label htmlFor="minPrice" className="tw:text-xs tw:font-medium tw:text-foreground/60">{t('Min price ($)')}</label>
                            <input id="minPrice" name="minPrice" type="number" min="0" step="1" defaultValue={minPrice} className="tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:text-sm" />
                        </div>
                        <div className="tw:flex tw:flex-col tw:gap-1">
                            <label htmlFor="maxPrice" className="tw:text-xs tw:font-medium tw:text-foreground/60">{t('Max price ($)')}</label>
                            <input id="maxPrice" name="maxPrice" type="number" min="0" step="1" defaultValue={maxPrice} className="tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-2 tw:text-sm" />
                        </div>
                    </div>

                    {colors.length > 0 && (
                        <div className="tw:flex tw:flex-col tw:gap-2">
                            <span className="tw:text-xs tw:font-medium tw:text-foreground/60">{t('Color')}</span>
                            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                                <label className="tw:cursor-pointer">
                                    <input type="radio" name="color" value="" defaultChecked={!color} className="tw:peer tw:sr-only" />
                                    <span className="tw:flex tw:h-8 tw:items-center tw:rounded-full tw:border tw:border-accent-muted tw:px-3 tw:text-xs tw:text-foreground/70 tw:transition-all tw:peer-checked:border-accent tw:peer-checked:bg-accent tw:peer-checked:text-white">{t('All')}</span>
                                </label>
                                {colors.map((c) => (
                                    <label key={c.id} className="tw:cursor-pointer">
                                        <input type="radio" name="color" value={c.id} defaultChecked={color === c.id} className="tw:peer tw:sr-only" />
                                        <span title={pick(c, 'name')} style={{ backgroundColor: c.hex }} className="tw:block tw:h-8 tw:w-8 tw:rounded-full tw:ring-1 tw:ring-accent-muted/50 tw:transition-all tw:peer-checked:ring-2 tw:peer-checked:ring-accent tw:peer-checked:ring-offset-2 tw:peer-checked:ring-offset-background" />
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
                        <label className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-foreground/70">
                            <input type="checkbox" name="onSale" value="1" defaultChecked={onSale} />
                            {t('Discounted items only')}
                        </label>
                        <div className="tw:flex tw:items-center tw:gap-4">
                            {activeFilterCount > 0 && <Link to="/products" className="tw:text-sm tw:text-accent tw:hover:underline">{t('Clear filters')}</Link>}
                            <button type="submit" className="tw:rounded-full tw:bg-accent tw:px-5 tw:py-2 tw:text-sm tw:font-medium tw:text-white tw:transition-all tw:hover:bg-accent/90 tw:active:scale-95">{t('Apply filters')}</button>
                        </div>
                    </div>
                </form>
            </details>

            {loading ? (
                <LoadingIndicator />
            ) : products?.length > 0 ? (
                <>
                    <div className="tw:mt-8 tw:flex tw:items-center tw:justify-between tw:gap-4">
                        <p className="tw:text-sm tw:text-foreground/60">{products.length === 1 ? t('1 item') : t('{n} items', { n: products.length })}</p>
                        <select aria-label={t('Sort by')} value={sort} onChange={(e) => changeSort(e.target.value)} className="tw:rounded-md tw:border tw:border-accent-muted tw:bg-white tw:px-3 tw:py-1.5 tw:text-sm">
                            {SORTS.map((s) => <option key={s.value} value={s.value}>{t(s.label)}</option>)}
                        </select>
                    </div>
                    <div className="tw:mt-4 tw:grid tw:grid-cols-2 tw:gap-x-4 tw:gap-y-12 tw:sm:gap-x-6 tw:lg:grid-cols-3 tw:lg:gap-x-8">
                        {products.map((p) => <ProductCard key={p.id} product={p} />)}
                    </div>
                </>
            ) : (
                <p className="tw:mt-10 tw:text-foreground/60">{t('No products match these filters.')}</p>
            )}
        </div>
    );
}
