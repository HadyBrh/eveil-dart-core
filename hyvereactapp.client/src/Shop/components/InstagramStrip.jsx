import { useEffect, useState } from 'react';
import axios from 'axios';
import { Camera } from 'lucide-react';
import Reveal from './Reveal';
import { siteConfig } from '../lib/site';
import { small } from '../lib/images';
import { useT } from '../lib/i18n';

// "Follow us on Instagram": the posts the admin picked (Dashboard → Store → Instagram).
// Shows nothing until at least one post is added.
export default function InstagramStrip() {
    const { t } = useT();
    const [posts, setPosts] = useState([]);

    useEffect(() => {
        let alive = true;
        axios.get('/api/Store/Instagram').then((r) => alive && setPosts(r.data || [])).catch(() => {});
        return () => { alive = false; };
    }, []);

    if (posts.length === 0) return null;

    return (
        <Reveal>
            <section className="tw:mx-auto tw:w-full tw:max-w-7xl tw:px-5 tw:py-20 tw:md:px-10 tw:md:py-24">
                <div className="tw:mb-10 tw:flex tw:flex-col tw:items-center tw:gap-3 tw:text-center">
                    <p className="tw:text-[12px] tw:font-medium tw:uppercase tw:tracking-[0.22em] tw:text-accent">{t('Follow along')}</p>
                    <h2 className="tw:font-serif tw:text-4xl tw:font-light tw:tracking-tight tw:text-foreground tw:md:text-5xl">{t('From the workshop')}</h2>
                    <a href={siteConfig.instagramUrl} target="_blank" rel="noopener noreferrer"
                        className="tw:mt-1 tw:inline-flex tw:items-center tw:gap-2 tw:text-foreground/70 tw:transition-colors tw:hover:text-accent">
                        <Camera className="tw:h-4 tw:w-4" /> <span dir="ltr">@{siteConfig.instagramHandle}</span>
                    </a>
                </div>
                <div className="tw:grid tw:grid-cols-2 tw:gap-2 tw:sm:grid-cols-4 tw:md:gap-3">
                    {posts.map((p) => (
                        <a key={p.id} href={p.postUrl} target="_blank" rel="noopener noreferrer" aria-label={p.caption || t('Open on Instagram')}
                            className="tw:group tw:relative tw:block tw:aspect-square tw:overflow-hidden tw:bg-sand">
                            <img src={small(p.imageUrl)} alt={p.caption || ''} loading="lazy"
                                className="tw:h-full tw:w-full tw:object-cover tw:transition-transform tw:duration-700 tw:group-hover:scale-105" />
                            <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:bg-foreground/0 tw:text-cream tw:opacity-0 tw:transition tw:duration-300 tw:group-hover:bg-foreground/35 tw:group-hover:opacity-100">
                                <Camera className="tw:h-7 tw:w-7" />
                            </span>
                        </a>
                    ))}
                </div>
            </section>
        </Reveal>
    );
}
