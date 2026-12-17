import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import LoadingIndicator from '../components/LoadingIndicator';
import { storeApi, useApi } from '../lib/api';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

// /search?q=bowl
export default function SearchPage() {
    const { t } = useT();
    useTitle(t('Search'));
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const query = (params.get('q') || '').trim();

    const { data: results, loading } = useApi(
        () => (query ? storeApi.products({ search: query }) : Promise.resolve([])),
        query,
    );

    const onSubmit = (e) => {
        e.preventDefault();
        const q = new FormData(e.currentTarget).get('q')?.toString().trim();
        navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    };

    return (
        <div className="tw:mx-auto tw:max-w-7xl tw:px-5 tw:py-12 tw:md:px-10 tw:md:py-16">
            <h1 className="tw:font-serif tw:text-3xl tw:text-foreground">{t('Search')}</h1>

            <form key={query} onSubmit={onSubmit} className="tw:mt-6 tw:flex tw:gap-2">
                <div className="tw:relative tw:flex-1">
                    <Search className="tw:pointer-events-none tw:absolute tw:start-3 tw:top-1/2 tw:h-4 tw:w-4 tw:-translate-y-1/2 tw:text-foreground/40" />
                    <input
                        name="q"
                        defaultValue={query}
                        placeholder={t('Search for wood art…')}
                        autoFocus
                        className="tw:w-full tw:rounded-full tw:border tw:border-accent-muted tw:bg-white tw:py-2.5 tw:ps-10 tw:pe-4 tw:outline-none tw:focus:border-accent"
                    />
                </div>
                <button type="submit" className="tw:rounded-full tw:bg-accent tw:px-6 tw:py-2.5 tw:text-sm tw:font-medium tw:text-white tw:transition-all tw:hover:bg-accent/90 tw:active:scale-95">{t('Search')}</button>
            </form>

            {!query ? (
                <p className="tw:mt-10 tw:text-foreground/60">{t('Search by product name, description, or category.')}</p>
            ) : loading ? (
                <LoadingIndicator />
            ) : results?.length > 0 ? (
                <>
                    <p className="tw:mt-8 tw:text-sm tw:text-foreground/60">
                        {results.length === 1 ? t('1 result for “{q}”', { q: query }) : t('{n} results for “{q}”', { n: results.length, q: query })}
                    </p>
                    <div className="tw:mt-4 tw:grid tw:grid-cols-2 tw:gap-x-4 tw:gap-y-12 tw:sm:gap-x-6 tw:lg:grid-cols-3 tw:lg:gap-x-8">
                        {results.map((p) => <ProductCard key={p.id} product={p} />)}
                    </div>
                </>
            ) : (
                <p className="tw:mt-10 tw:text-foreground/60">
                    {t('No results for “{q}”. Try a different word, or', { q: query })}{' '}
                    <Link to="/contact" className="tw:text-accent tw:underline">{t('ask us')}</Link>{' '}
                    {t('— we may just not have it listed yet.')}
                </p>
            )}
        </div>
    );
}
