import { loadShopConfig } from './shopConfig';

/*
  Google Analytics 4 + Meta (Facebook / Instagram) Pixel for the shop.
  The IDs come from appsettings.json → "Shop" (empty = that one is off).
  Nothing loads on localhost, so testing doesn't count as real visits.
*/
const isLocal = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);

let started = null;

function addScript(src) {
    const s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
}

function startGoogle(id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { send_page_view: false });                  // page views are sent by pageView()
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
}

function startMeta(id) {
    if (window.fbq) return;
    const fbq = function fbq() { fbq.callMethod ? fbq.callMethod(...arguments) : fbq.queue.push(arguments); };
    fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
    window.fbq = fbq;
    window._fbq = fbq;
    addScript('https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', id);
}

// Called once by the shop layout.
export function startAnalytics() {
    if (started || isLocal()) return started;
    started = loadShopConfig().then((c) => {
        if (c?.googleAnalyticsId) startGoogle(c.googleAnalyticsId);
        if (c?.metaPixelId) startMeta(c.metaPixelId);
    });
    return started;
}

export function pageView(path) {
    startAnalytics()?.then(() => {
        window.gtag?.('event', 'page_view', { page_path: path, page_location: window.location.href });
        window.fbq?.('track', 'PageView');
    });
}

// "Thank you" page — counted once per order, even if the page is refreshed.
export function purchase({ orderNumber, total, items }) {
    const key = `purchase_tracked_${orderNumber}`;
    try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
    } catch { /* private browsing — send anyway */ }

    startAnalytics()?.then(() => {
        window.gtag?.('event', 'purchase', {
            transaction_id: String(orderNumber),
            value: total,
            currency: 'USD',
            items: (items || []).map((i) => ({ item_name: i.name, item_variant: i.variantLabel || undefined, price: i.price, quantity: i.quantity })),
        });
        window.fbq?.('track', 'Purchase', { value: total, currency: 'USD' });
    });
}
