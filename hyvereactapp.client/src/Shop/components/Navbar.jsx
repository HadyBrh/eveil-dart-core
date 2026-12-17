import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useCartCount } from '../store/cart';
import { useWishlistCount } from '../store/wishlist';
import { useArabicAvailable, useLangStore, useT } from '../lib/i18n';

const NAV_LINKS = [
    { to: '/products', label: 'Shop' },
    { to: '/about', label: 'Our story' },
    { to: '/contact', label: 'Contact' },
    { to: '/track-order', label: 'Track order' },
];

const iconButton = 'tw:flex tw:h-10 tw:w-10 tw:items-center tw:justify-center tw:rounded-full tw:text-foreground/80 tw:transition tw:hover:bg-sand tw:hover:text-accent tw:active:scale-90';

export default function Navbar() {
    const [open, setOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const itemCount = useCartCount();
    const savedCount = useWishlistCount();
    const { t, isAr } = useT();
    const setLang = useLangStore((s) => s.setLang);
    const switchLanguage = () => setLang(isAr ? 'en' : 'ar');
    const arabicAvailable = useArabicAvailable();     // the admin can turn Arabic off

    // A soft shadow appears once the page is scrolled
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const toggleSearch = () => { setOpen(false); setSearchOpen((v) => !v); };
    const toggleMenu = () => { setSearchOpen(false); setOpen((v) => !v); };
    // Home page: the menu floats over the big photo (see-through cream, blurred)
    const overHero = pathname === '/';
    const isActive = (to) => pathname === to || pathname.startsWith(`${to}/`);

    const onSearch = (e) => {
        e.preventDefault();
        const q = new FormData(e.currentTarget).get('q')?.toString().trim();
        setSearchOpen(false);
        navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    };

    return (
        <header className={`tw:top-0 tw:z-50 tw:backdrop-blur-md tw:transition-[background-color,box-shadow] tw:duration-300 ${overHero ? 'tw:fixed tw:inset-x-0' : 'tw:sticky'} ${overHero && !scrolled ? 'tw:bg-background/45' : 'tw:bg-background/95'} ${scrolled ? 'tw:shadow-[0_1px_0_rgba(92,61,46,0.12),0_8px_24px_-12px_rgba(43,33,27,0.18)]' : ''}`}>
            <div className="tw:mx-auto tw:flex tw:max-w-7xl tw:items-center tw:justify-between tw:gap-6 tw:px-5 tw:py-3 tw:md:px-10">
                <Link to="/" onClick={() => setOpen(false)} className="tw:shrink-0" aria-label={t("Eveil d'Art — home")}>
                    <img src="/logo.png" alt="Eveil d'Art" width={160} height={150} className="tw:h-12 tw:w-auto tw:md:h-14" />
                </Link>

                <nav className="tw:hidden tw:items-center tw:gap-9 tw:md:flex">
                    {NAV_LINKS.map((link) => (
                        <Link
                            key={link.to}
                            to={link.to}
                            className={`tw:group tw:relative tw:py-1 tw:text-[13px] tw:font-medium tw:uppercase tw:tracking-[0.14em] tw:transition-colors tw:hover:text-accent ${isActive(link.to) ? 'tw:text-accent' : 'tw:text-foreground/75'}`}
                        >
                            {t(link.label)}
                            <span className={`tw:absolute tw:-bottom-0.5 tw:start-0 tw:h-px tw:w-full tw:origin-left tw:rtl:origin-right tw:bg-accent tw:transition-transform tw:duration-300 tw:group-hover:scale-x-100 ${isActive(link.to) ? 'tw:scale-x-100' : 'tw:scale-x-0'}`} />
                        </Link>
                    ))}
                </nav>

                <div className="tw:flex tw:items-center tw:gap-1">
                    <button type="button" onClick={toggleSearch} aria-label={searchOpen ? t('Close search') : t('Search')} className={iconButton}>
                        {searchOpen ? <X className="tw:h-5 tw:w-5" /> : <Search className="tw:h-5 tw:w-5" />}
                    </button>

                    {arabicAvailable && (
                    <button type="button" onClick={switchLanguage} lang={isAr ? 'en' : 'ar'}
                        aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'} title={isAr ? 'English' : 'العربية'}
                        className={`${iconButton} tw:text-[13px] tw:font-semibold`}>
                        {isAr ? 'EN' : 'ع'}
                    </button>
                    )}

                    <Link to="/wishlist" className={`${iconButton} tw:relative tw:hidden tw:sm:flex`} aria-label={t('Wishlist ({n} saved)', { n: savedCount })}>
                        <Heart className="tw:h-5 tw:w-5" />
                        {savedCount > 0 && (
                            <span key={savedCount} className="tw:absolute tw:end-0.5 tw:top-0.5 tw:flex tw:h-[18px] tw:min-w-[18px] tw:animate-bump tw:items-center tw:justify-center tw:rounded-full tw:bg-accent-muted tw:px-1 tw:text-[10px] tw:font-semibold tw:text-foreground">
                                {savedCount}
                            </span>
                        )}
                    </Link>

                    <Link to="/account" aria-label={t('My account')} className={iconButton}>
                        <User className="tw:h-5 tw:w-5" />
                    </Link>

                    <Link to="/cart" className={`${iconButton} tw:relative`} aria-label={t('View cart ({n} items)', { n: itemCount })}>
                        <ShoppingBag className="tw:h-5 tw:w-5" />
                        {itemCount > 0 && (
                            <span key={itemCount} className="tw:absolute tw:end-0.5 tw:top-0.5 tw:flex tw:h-[18px] tw:min-w-[18px] tw:animate-bump tw:items-center tw:justify-center tw:rounded-full tw:bg-accent tw:px-1 tw:text-[10px] tw:font-semibold tw:text-white">
                                {itemCount}
                            </span>
                        )}
                    </Link>

                    <button type="button" className={`${iconButton} tw:md:hidden`} aria-label={open ? t('Close menu') : t('Open menu')} aria-expanded={open} onClick={toggleMenu}>
                        {open ? <X className="tw:h-5 tw:w-5" /> : <Menu className="tw:h-5 tw:w-5" />}
                    </button>
                </div>
            </div>

            <div className={`tw:overflow-hidden tw:transition-all tw:duration-300 ${searchOpen ? 'tw:max-h-24 tw:opacity-100' : 'tw:max-h-0 tw:opacity-0'}`}>
                <form onSubmit={onSearch} className="tw:mx-auto tw:flex tw:max-w-3xl tw:items-center tw:gap-3 tw:border-t tw:border-accent-muted/40 tw:px-5 tw:py-4">
                    <Search className="tw:h-5 tw:w-5 tw:shrink-0 tw:text-foreground/40" />
                    <input
                        name="q"
                        placeholder={t('Search for bowls, boards, gifts…')}
                        aria-label={t('Search the shop')}
                        autoFocus={searchOpen}
                        className="tw:flex-1 tw:bg-transparent tw:py-2 tw:font-serif tw:text-xl tw:outline-none tw:placeholder:text-foreground/35"
                    />
                    <button type="submit" className="tw:text-[13px] tw:font-medium tw:uppercase tw:tracking-[0.14em] tw:text-accent tw:hover:underline">
                        {t('Search')}
                    </button>
                </form>
            </div>

            <div className={`tw:overflow-hidden tw:transition-all tw:duration-300 tw:md:hidden ${open ? 'tw:max-h-96 tw:opacity-100' : 'tw:max-h-0 tw:opacity-0'}`}>
                <nav className="tw:flex tw:flex-col tw:border-t tw:border-accent-muted/40 tw:px-5 tw:py-2">
                    {NAV_LINKS.map((link) => (
                        <Link
                            key={link.to}
                            to={link.to}
                            onClick={() => setOpen(false)}
                            className={`tw:border-b tw:border-accent-muted/25 tw:py-3.5 tw:font-serif tw:text-xl ${isActive(link.to) ? 'tw:text-accent' : 'tw:text-foreground'}`}
                        >
                            {t(link.label)}
                        </Link>
                    ))}
                    <Link to="/wishlist" onClick={() => setOpen(false)}
                        className={`tw:flex tw:items-center tw:justify-between tw:py-3.5 tw:font-serif tw:text-xl tw:sm:hidden ${isActive('/wishlist') ? 'tw:text-accent' : 'tw:text-foreground'}`}>
                        {t('Wishlist')}
                        {savedCount > 0 && <span className="tw:font-sans tw:text-sm tw:text-foreground/60">{savedCount}</span>}
                    </Link>
                </nav>
            </div>
        </header>
    );
}
