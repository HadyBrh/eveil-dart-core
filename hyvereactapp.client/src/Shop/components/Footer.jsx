import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowRight, Camera, Check, MessageCircle } from 'lucide-react';
import { siteConfig } from '../lib/site';
import { useSiteContent } from '../lib/content';
import { errorMessage } from '../lib/api';
import WoodRings from './WoodRings';
import { useT } from '../lib/i18n';

const LINKS = [
    { to: '/products', label: 'Shop' },
    { to: '/about', label: 'Our story' },
    { to: '/contact', label: 'Contact' },
    { to: '/track-order', label: 'Track an order' },
    { to: '/wishlist', label: 'Wishlist' },
    { to: '/account', label: 'My account' },
];

const eyebrow = 'tw:text-[11px] tw:font-medium tw:uppercase tw:tracking-[0.2em] tw:text-cream/55';

// The newsletter box: e-mail + arrow. Saved on Dashboard → Store → Newsletter.
function Newsletter({ title, text }) {
    const { t } = useT();
    const [email, setEmail] = useState('');
    const [state, setState] = useState({ status: 'idle', message: '' });

    const submit = async (e) => {
        e.preventDefault();
        setState({ status: 'sending', message: '' });
        try {
            const { data } = await axios.post('/api/Store/Subscribe', { email });
            setState({ status: 'done', message: t(data?.message || "Thank you — you're on the list.") });
            setEmail('');
        } catch (err) {
            setState({ status: 'error', message: t(errorMessage(err, 'Could not sign you up. Please try again.')) });
        }
    };

    return (
        <div className="tw:flex tw:flex-col tw:gap-4">
            <p className={eyebrow}>{title || t('Join our journey')}</p>
            {text && <p className="tw:max-w-sm tw:text-sm tw:leading-relaxed tw:text-cream/75">{text}</p>}
            <form onSubmit={submit} className="tw:flex tw:max-w-sm tw:items-center tw:border-b tw:border-cream/35 tw:transition-colors tw:focus-within:border-cream">
                <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('Your e-mail address')}
                    aria-label={t('Your e-mail address')}
                    className="tw:flex-1 tw:bg-transparent tw:py-3 tw:text-cream tw:outline-none tw:placeholder:text-cream/45"
                />
                <button
                    type="submit"
                    disabled={state.status === 'sending'}
                    aria-label={t('Subscribe')}
                    className="tw:flex tw:h-10 tw:w-10 tw:items-center tw:justify-center tw:text-cream tw:transition-transform tw:hover:translate-x-1 tw:rtl:hover:-translate-x-1 tw:disabled:opacity-50"
                >
                    {state.status === 'done' ? <Check className="tw:h-5 tw:w-5" /> : <ArrowRight className="tw:h-5 tw:w-5 tw:rtl:rotate-180" />}
                </button>
            </form>
            {state.message && (
                <p role="status" className={`tw:text-sm ${state.status === 'error' ? 'tw:text-[#f3b9a6]' : 'tw:text-cream/80'}`}>{state.message}</p>
            )}
        </div>
    );
}

export default function Footer() {
    const content = useSiteContent();
    const { t, pick } = useT();

    return (
        <footer className="tw:relative tw:overflow-hidden tw:bg-forest tw:text-cream">
            {/* wood-grain rings, like the logo */}
            <WoodRings className="tw:pointer-events-none tw:absolute tw:-bottom-40 tw:-end-32 tw:h-[30rem] tw:w-[30rem] tw:text-cream tw:opacity-[0.12] tw:md:-end-16" />

            <div className="tw:relative tw:mx-auto tw:grid tw:max-w-7xl tw:gap-12 tw:px-5 tw:pb-10 tw:pt-16 tw:md:grid-cols-12 tw:md:px-10 tw:md:pt-20">
                <div className="tw:flex tw:flex-col tw:gap-4 tw:md:col-span-5">
                    <Link to="/" className="tw:font-serif tw:text-4xl tw:leading-none tw:tracking-tight tw:md:text-5xl">{siteConfig.name}</Link>
                    <p className="tw:max-w-xs tw:text-sm tw:leading-relaxed tw:text-cream/70">{pick(content, 'footerTagline') || t(siteConfig.tagline)}</p>
                    <div className="tw:mt-2 tw:flex tw:gap-2">
                        <a href={siteConfig.whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
                            className="tw:flex tw:h-10 tw:w-10 tw:items-center tw:justify-center tw:rounded-full tw:border tw:border-cream/30 tw:transition tw:hover:border-cream tw:hover:bg-cream tw:hover:text-forest">
                            <MessageCircle className="tw:h-4 tw:w-4" />
                        </a>
                        <a href={siteConfig.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram"
                            className="tw:flex tw:h-10 tw:w-10 tw:items-center tw:justify-center tw:rounded-full tw:border tw:border-cream/30 tw:transition tw:hover:border-cream tw:hover:bg-cream tw:hover:text-forest">
                            <Camera className="tw:h-4 tw:w-4" />
                        </a>
                    </div>
                </div>

                <nav className="tw:flex tw:flex-col tw:gap-3 tw:md:col-span-3" aria-label={t('Footer')}>
                    <p className={eyebrow}>{t('Explore')}</p>
                    {LINKS.map((l) => (
                        <Link key={l.to} to={l.to} className="tw:w-fit tw:text-[15px] tw:text-cream/85 tw:transition-colors tw:hover:text-cream tw:hover:underline tw:hover:underline-offset-4">
                            {t(l.label)}
                        </Link>
                    ))}
                </nav>

                <div className="tw:md:col-span-4">
                    <Newsletter title={pick(content, 'newsletterTitle')} text={pick(content, 'newsletterText')} />
                </div>
            </div>

            <div className="tw:relative tw:mx-auto tw:flex tw:max-w-7xl tw:flex-col tw:gap-2 tw:border-t tw:border-cream/15 tw:px-5 tw:py-6 tw:text-xs tw:text-cream/50 tw:sm:flex-row tw:sm:justify-between tw:md:px-10">
                <p>&copy; {new Date().getFullYear()} {siteConfig.name}. {t('Handmade in Lebanon.')}</p>
                <p>{t('Cash on delivery across Lebanon')}</p>
            </div>
        </footer>
    );
}
