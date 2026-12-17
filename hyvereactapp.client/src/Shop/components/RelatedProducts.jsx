import { useEffect, useState } from 'react';
import axios from 'axios';
import ProductCard from './ProductCard';
import Reveal from './Reveal';
import { useT } from '../lib/i18n';

// "You may also like" under a product: up to 4 pieces, same category first.
export default function RelatedProducts({ slug }) {
    const { t } = useT();
    const [items, setItems] = useState([]);

    useEffect(() => {
        let alive = true;
        axios.get(`/api/Store/Products/${encodeURIComponent(slug)}/Related`)
            .then((r) => alive && setItems(r.data || []))
            .catch(() => alive && setItems([]));
        return () => { alive = false; };
    }, [slug]);

    if (items.length === 0) return null;

    return (
        <Reveal>
            <section className="tw:border-t tw:border-accent-muted/40 tw:bg-cream/60">
                <div className="tw:mx-auto tw:w-full tw:max-w-7xl tw:px-5 tw:py-16 tw:md:px-10 tw:md:py-20">
                    <h2 className="tw:mb-10 tw:font-serif tw:text-3xl tw:font-light tw:tracking-tight tw:text-foreground tw:md:text-4xl">{t('You may also like')}</h2>
                    <div className="tw:grid tw:grid-cols-2 tw:gap-x-4 tw:gap-y-12 tw:sm:gap-x-6 tw:lg:grid-cols-4 tw:lg:gap-x-8">
                        {items.map((p) => <ProductCard key={p.id} product={p} />)}
                    </div>
                </div>
            </section>
        </Reveal>
    );
}
