import { pickField, shown, translate, useLangStore } from './i18n';

// Shop-wide settings: name, contact links, money format.
export const siteConfig = {
    name: "Eveil d'Art",
    tagline: 'Unique. Artistic. Made with love.',
    whatsappNumber: '96170174697',
    instagramHandle: 'eveil.dart',
    get whatsappUrl() {
        return `https://wa.me/${this.whatsappNumber}`;
    },
    get instagramUrl() {
        return `https://instagram.com/${this.instagramHandle}`;
    },
};

// 23 → "$23.00"
export const money = (value) => `$${Number(value || 0).toFixed(2)}`;

// WhatsApp link with a ready-made message about one product
export function productWhatsAppUrl(product) {
    const { price, slug } = product;
    const name = pickField(product, 'name', shown(useLangStore.getState()));
    const productUrl = `${window.location.origin}/products/${slug}`;
    const message = translate('Hi! I have a question about "{name}" ({price}):', { name, price: money(price) }) + `\n${productUrl}`;
    return `${siteConfig.whatsappUrl}?text=${encodeURIComponent(message)}`;
}
