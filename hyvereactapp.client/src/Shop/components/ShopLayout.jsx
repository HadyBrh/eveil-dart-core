import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import SplashScreen from './SplashScreen';
import { pageView } from '../lib/analytics';
import { useDocumentLanguage, useT } from '../lib/i18n';
import '../shop.css';

// The frame around every shop page: navbar on top, footer at the bottom.
// `shop-root` turns on the shop's own styles (see shop.css). The shop has its own language
// switch (English / Arabic, see lib/i18n.js) — Arabic turns the page right-to-left.
export default function ShopLayout() {
    const { pathname } = useLocation();
    const { dir, lang } = useT();
    useDocumentLanguage();

    // A new page starts at the top (a single-page app doesn't do this by itself).
    useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

    // Google Analytics / Meta Pixel: one page view per page (off on localhost).
    const { search } = useLocation();
    useEffect(() => { pageView(pathname + search); }, [pathname, search]);

    return (
        <div className="shop-root tw:flex tw:min-h-screen tw:flex-col tw:bg-background tw:font-sans tw:text-foreground tw:antialiased" dir={dir} lang={lang}>
            <SplashScreen />
            <Navbar />
            <main className="tw:flex-1">
                {/* key = page address → the fade-in animation replays on every page change */}
                <div key={pathname} className="tw:animate-page-in">
                    <Outlet />
                </div>
            </main>
            <Footer />
        </div>
    );
}
