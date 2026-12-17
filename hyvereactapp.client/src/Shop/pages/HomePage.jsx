import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import Reveal from '../components/Reveal';
import InstagramStrip from '../components/InstagramStrip';
import ArrowLink from '../components/ArrowLink';
import { storeApi, useApi } from '../lib/api';
import { useSiteContent } from '../lib/content';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

const HOMEPAGE_PRODUCT_LIMIT = 6;

export default function HomePage() {
    useTitle(null);
    const content = useSiteContent();
    const { t, pick, isAr } = useT();
    const { data: all } = useApi(() => storeApi.products(), 'home');

    const list = all || [];
    const featured = list.filter((p) => p.featured);
    const products = (featured.length > 0 ? featured : list).slice(0, HOMEPAGE_PRODUCT_LIMIT);

    // No picture uploaded yet? Borrow product photos so the page never looks empty.
    const photos = list.flatMap((p) => p.images || []).map((i) => i.url);
    const heroImage = content.heroImageUrl || photos[0];
    const storyImage = content.storyImageUrl || photos[1] || photos[0];
    const loaded = Object.keys(content).length > 0;

    return (
        <div className="tw:flex tw:flex-col">
            {/* ------------------------------------------------------------ hero */}
            <section className="tw:relative tw:isolate tw:flex tw:min-h-[78svh] tw:items-end tw:overflow-hidden tw:bg-foreground tw:md:min-h-[86svh] tw:md:items-center">
                {heroImage && (
                    <img
                        src={heroImage}
                        alt=""
                        fetchPriority="high"
                        className="tw:absolute tw:inset-0 tw:-z-20 tw:h-full tw:w-full tw:animate-hero-zoom tw:object-cover"
                    />
                )}
                {/* darkens the text side (left, or right in Arabic) and the bottom so the words stay readable on any photo */}
                <div
                    aria-hidden="true"
                    className="tw:absolute tw:inset-0 tw:-z-10"
                    style={{ background: `linear-gradient(${isAr ? 260 : 100}deg, rgba(43,33,27,.82) 0%, rgba(43,33,27,.55) 38%, rgba(43,33,27,.12) 72%), linear-gradient(0deg, rgba(43,33,27,.55) 0%, rgba(43,33,27,0) 45%)` }}
                />

                <div className="tw:mx-auto tw:w-full tw:max-w-7xl tw:px-5 tw:pb-16 tw:pt-32 tw:md:px-10 tw:md:pb-24 tw:md:pt-36">
                    {loaded && (
                        <div className="tw:flex tw:max-w-3xl tw:flex-col tw:items-start tw:gap-7">
                            <h1 className="tw:animate-hero-rise tw:font-serif tw:text-[2.9rem] tw:font-light tw:leading-[0.98] tw:tracking-tight tw:text-cream tw:sm:text-6xl tw:md:text-7xl tw:lg:text-[5.5rem]">
                                {pick(content, 'heroTitle')}
                            </h1>
                            {pick(content, 'heroSubtitle') && (
                                <p className="tw:max-w-md tw:animate-hero-rise tw:text-base tw:leading-relaxed tw:text-cream/80 tw:md:text-lg" style={{ animationDelay: '.15s' }}>
                                    {pick(content, 'heroSubtitle')}
                                </p>
                            )}
                            <Link
                                to="/products"
                                style={{ animationDelay: '.3s' }}
                                className="tw:group tw:mt-1 tw:inline-flex tw:animate-hero-rise tw:items-center tw:gap-3 tw:bg-cream tw:px-7 tw:py-4 tw:text-[12px] tw:font-semibold tw:uppercase tw:tracking-[0.2em] tw:text-foreground tw:transition-colors tw:duration-300 tw:hover:bg-accent tw:hover:text-cream"
                            >
                                {pick(content, 'heroButtonText') || t('Shop the collection')}
                                <ArrowRight className="tw:h-4 tw:w-4 tw:transition-transform tw:duration-300 tw:group-hover:translate-x-1 tw:rtl:rotate-180 tw:rtl:group-hover:-translate-x-1" />
                            </Link>
                        </div>
                    )}
                </div>
            </section>

            {/* ------------------------------------------------------------ featured pieces */}
            <Reveal>
                <section className="tw:mx-auto tw:w-full tw:max-w-7xl tw:px-5 tw:py-20 tw:md:px-10 tw:md:py-28">
                    <div className="tw:mb-10 tw:flex tw:items-end tw:justify-between tw:gap-6 tw:md:mb-14">
                        <h2 className="tw:font-serif tw:text-4xl tw:font-light tw:tracking-tight tw:text-foreground tw:md:text-5xl">
                            {pick(content, 'featuredTitle') || t('Featured pieces')}
                        </h2>
                        <ArrowLink to="/products" className="tw:shrink-0 tw:text-foreground tw:hover:text-accent">{t('View all')}</ArrowLink>
                    </div>

                    {products.length > 0 ? (
                        <div className="tw:grid tw:grid-cols-2 tw:gap-x-4 tw:gap-y-12 tw:sm:gap-x-6 tw:lg:grid-cols-3 tw:lg:gap-x-8 tw:lg:gap-y-16">
                            {products.map((p) => <ProductCard key={p.id} product={p} />)}
                        </div>
                    ) : (
                        <p className="tw:text-foreground/60">{all ? t('New pieces are on their way — check back soon.') : ''}</p>
                    )}
                </section>
            </Reveal>

            {/* ------------------------------------------------------------ story */}
            <Reveal>
                <section className="tw:grid tw:md:min-h-[620px] tw:md:grid-cols-2">
                    <div className="tw:relative tw:aspect-[4/3] tw:overflow-hidden tw:bg-sand tw:md:aspect-auto">
                        {storyImage && <img src={storyImage} alt="" loading="lazy" className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover" />}
                    </div>
                    <div className="tw:flex tw:items-center tw:bg-sand tw:px-6 tw:py-16 tw:md:px-16 tw:lg:px-24">
                        <div className="tw:flex tw:max-w-lg tw:flex-col tw:items-start tw:gap-6">
                            {pick(content, 'storyEyebrow') && (
                                <p className="tw:text-[12px] tw:font-medium tw:uppercase tw:tracking-[0.22em] tw:text-accent">{pick(content, 'storyEyebrow')}</p>
                            )}
                            <h2 className="tw:font-serif tw:text-4xl tw:font-light tw:leading-[1.05] tw:tracking-tight tw:text-foreground tw:md:text-6xl">
                                {pick(content, 'storyTitle')}
                            </h2>
                            {pick(content, 'storyText') && <p className="tw:text-base tw:leading-relaxed tw:text-foreground/70 tw:md:text-lg">{pick(content, 'storyText')}</p>}
                            <ArrowLink to="/about" className="tw:mt-2 tw:text-foreground tw:hover:text-accent">
                                {pick(content, 'storyButtonText') || t('Our story')}
                            </ArrowLink>
                        </div>
                    </div>
                </section>
            </Reveal>

            {/* ------------------------------------------------------------ instagram (hidden until posts are added) */}
            <InstagramStrip />
        </div>
    );
}
