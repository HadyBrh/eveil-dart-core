import { MessageCircle } from 'lucide-react';
import ArrowLink from '../components/ArrowLink';
import { paragraphs, useSiteContent } from '../lib/content';
import { siteConfig } from '../lib/site';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

// /about — "Our story". Text and picture come from Dashboard → Store → Homepage.
export default function AboutPage() {
    const content = useSiteContent();
    const { t, pick } = useT();
    const title = pick(content, 'aboutTitle') || t('Our story');
    useTitle(title);
    const image = content.aboutImageUrl || content.storyImageUrl;
    const [first, ...rest] = paragraphs(pick(content, 'aboutText'));

    return (
        <div className="tw:flex tw:flex-col">
            <header className="tw:mx-auto tw:w-full tw:max-w-7xl tw:px-5 tw:pb-12 tw:pt-16 tw:md:px-10 tw:md:pb-16 tw:md:pt-24">
                <p className="tw:text-[12px] tw:font-medium tw:uppercase tw:tracking-[0.22em] tw:text-accent">{siteConfig.name}</p>
                <h1 className="tw:mt-4 tw:max-w-4xl tw:font-serif tw:text-5xl tw:font-light tw:leading-[1] tw:tracking-tight tw:text-foreground tw:md:text-7xl">
                    {title}
                </h1>
            </header>

            <section className="tw:mx-auto tw:grid tw:w-full tw:max-w-7xl tw:gap-12 tw:px-5 tw:pb-24 tw:md:grid-cols-12 tw:md:gap-16 tw:md:px-10">
                {image && (
                    <div className="tw:relative tw:aspect-[4/5] tw:overflow-hidden tw:bg-sand tw:md:sticky tw:md:top-28 tw:md:col-span-5 tw:md:self-start">
                        <img src={image} alt="" className="tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-cover" />
                    </div>
                )}

                <div className={`tw:flex tw:flex-col tw:gap-6 ${image ? 'tw:md:col-span-7' : 'tw:md:col-span-8'}`}>
                    {first && <p className="tw:font-serif tw:text-2xl tw:font-light tw:leading-snug tw:text-foreground tw:md:text-3xl">{first}</p>}
                    {rest.map((p, i) => (
                        <p key={i} className="tw:text-base tw:leading-relaxed tw:text-foreground/75 tw:md:text-lg">{p}</p>
                    ))}

                    <div className="tw:mt-6 tw:flex tw:flex-wrap tw:items-center tw:gap-8 tw:border-t tw:border-accent-muted/50 tw:pt-8">
                        <ArrowLink to="/products" className="tw:text-foreground tw:hover:text-accent">{t('Shop the collection')}</ArrowLink>
                        <a href={siteConfig.whatsappUrl} target="_blank" rel="noopener noreferrer" className="tw:inline-flex tw:items-center tw:gap-2 tw:text-[12px] tw:font-medium tw:uppercase tw:tracking-[0.18em] tw:text-foreground/70 tw:transition-colors tw:hover:text-accent">
                            <MessageCircle className="tw:h-4 tw:w-4" />
                            {t('Custom request')}
                        </a>
                    </div>
                </div>
            </section>
        </div>
    );
}
