import { ChartColumn as LuChartColumn, House as LuHouse, Mail as LuMail, Star as LuStar, Images as LuImages, Building2 as LuBuilding2, Tags as LuTags, Package as LuPackage, ShoppingBag as LuShoppingBag, Palette as LuPalette, TicketPercent as LuTicketPercent, Coins as LuCoins, Flag as LuFlag, GalleryHorizontal as LuGalleryHorizontal, Globe as LuGlobe, History as LuHistory, Languages as LuLanguages, Layers as LuLayers, LayoutDashboard as LuLayoutDashboard, LogIn as LuLogIn, Map as LuMap, MapPin as LuMapPin, MousePointerClick as LuMousePointerClick, Settings2 as LuSettings2, ShieldCheck as LuShieldCheck, SlidersHorizontal as LuSlidersHorizontal, User as LuUser, Users as LuUsers } from 'lucide-react';

const ADMIN = ['SuperUser', 'Admin'];
const SUPER = ['SuperUser'];

/*
  NAV_GROUPS — single source of truth for the sidebar, breadcrumbs and the Ctrl+K
  command palette. `title` / `group` are i18n keys. `roles` limits visibility
  (omit = everyone signed in). An item with `children` renders as a collapsible
  section. `keywords` help the command palette find a page.
*/
export const NAV_GROUPS = [
    {
        group: 'NAV_OVERVIEW',
        items: [
            { segment: 'dashboard', title: 'DASHBOARD', icon: <LuLayoutDashboard />, keywords: 'home kpi analytics' },
        ],
    },
    {
        group: 'NAV_STORE',
        roles: ADMIN,
        items: [
            { segment: 'orders', title: 'ORDERS', icon: <LuShoppingBag />, roles: ADMIN, keywords: 'sales purchases delivery' },
            { segment: 'reports', title: 'REPORTS', icon: <LuChartColumn />, roles: ADMIN, keywords: 'sales revenue stock analytics excel export statistics' },
            { segment: 'catalog', title: 'PRODUCTS', icon: <LuPackage />, roles: ADMIN, keywords: 'items catalog stock inventory' },
            { segment: 'categories', title: 'CATEGORIES', icon: <LuTags />, roles: ADMIN, keywords: 'shop catalog collections' },
            { segment: 'colors', title: 'COLORS', icon: <LuPalette />, roles: ADMIN, keywords: 'swatch finish' },
            { segment: 'promoCodes', title: 'PROMO_CODES', icon: <LuTicketPercent />, roles: ADMIN, keywords: 'discount coupon voucher' },
            { segment: 'homepage', title: 'HOMEPAGE', icon: <LuHouse />, roles: ADMIN, keywords: 'content hero banner story footer about texts' },
            { segment: 'reviews', title: 'REVIEWS', icon: <LuStar />, roles: ADMIN, keywords: 'ratings stars customer reviews approve' },
            { segment: 'instagram', title: 'INSTAGRAM', icon: <LuImages />, roles: ADMIN, keywords: 'instagram feed posts photos social' },
            { segment: 'newsletter', title: 'NEWSLETTER', icon: <LuMail />, roles: ADMIN, keywords: 'subscribers emails mailing list' },
        ],
    },
    {
        group: 'NAV_PEOPLE',
        roles: ADMIN,
        items: [
            { segment: 'users', title: 'USERS', icon: <LuUsers />, roles: ADMIN, keywords: 'customers staff accounts' },
        ],
    },
    {
        group: 'NAV_MY_ACCOUNT',
        customerOnly: true,
        items: [
            { segment: 'my-addresses', title: 'MY_ADDRESSES', icon: <LuMapPin />, customerOnly: true, keywords: 'address delivery shipping location' },
            { segment: 'profile', title: 'PROFILE', icon: <LuUser />, customerOnly: true },
        ],
    },
    {
        group: 'NAV_CONFIGURATION',
        roles: ADMIN,
        items: [
            { segment: 'settings', title: 'SETTINGS', icon: <LuSlidersHorizontal />, roles: ADMIN },
            { segment: 'sliders', title: 'SLIDERS', icon: <LuGalleryHorizontal />, roles: ADMIN, keywords: 'banners carousel mobile' },
            {
                segment: 'geography',
                title: 'NAV_GEOGRAPHY',
                icon: <LuMap />,
                roles: ADMIN,
                children: [
                    { segment: 'regions', title: 'REGIONS', icon: <LuGlobe />, roles: SUPER },
                    { segment: 'countries', title: 'COUNTRIES', icon: <LuFlag />, roles: ADMIN },
                    { segment: 'states', title: 'STATES', icon: <LuMapPin />, roles: ADMIN },
                    { segment: 'cities', title: 'CITIES', icon: <LuBuilding2 />, roles: ADMIN },
                    { segment: 'areas', title: 'AREAS', icon: <LuLayers />, roles: ADMIN },
                    { segment: 'countrySettings', title: 'COUNTRY_SETTING', icon: <LuSettings2 />, roles: SUPER },
                ],
            },
            { segment: 'currencies', title: 'CURRENCIES', icon: <LuCoins />, roles: SUPER },
            {
                segment: 'content',
                title: 'NAV_LANGUAGE_CONTENT',
                icon: <LuLanguages />,
                roles: SUPER,
                children: [
                    { segment: 'languages', title: 'LANGUAGES', icon: <LuGlobe />, roles: SUPER },
                    { segment: 'localization', title: 'LOCALIZATION', icon: <LuLanguages />, roles: SUPER },
                    { segment: 'sliderActionDefinition', title: 'SLIDERACTIONDEFINITION', icon: <LuMousePointerClick />, roles: SUPER },
                ],
            },
        ],
    },
    {
        group: 'NAV_SECURITY',
        roles: SUPER,
        items: [
            { segment: 'auditLogs', title: 'AUDITLOGS', icon: <LuHistory />, roles: SUPER, keywords: 'changes history' },
            { segment: 'loginAudit', title: 'LOGINAUDIT', icon: <LuLogIn />, roles: SUPER, keywords: 'sign in security' },
        ],
    },
];

export const SECURITY_ICON = <LuShieldCheck />;

const allowed = (entry, roles) => {
    if (entry.customerOnly) return !roles.some(r => ADMIN.includes(r));
    return !entry.roles || entry.roles.some(r => roles.includes(r));
};

// Groups/items the given roles may see (empty groups and sections dropped).
export function navForRoles(roles = []) {
    return NAV_GROUPS
        .filter(g => allowed(g, roles))
        .map(g => ({
            ...g,
            items: g.items
                .filter(i => allowed(i, roles))
                .map(i => (i.children ? { ...i, children: i.children.filter(c => allowed(c, roles)) } : i))
                .filter(i => !i.children || i.children.length > 0),
        }))
        .filter(g => g.items.length > 0);
}

// Flat list of navigable pages with their group/section trail (for search + breadcrumbs).
export function flattenNav(groups) {
    const out = [];
    groups.forEach(g => g.items.forEach(i => {
        if (i.children) i.children.forEach(c => out.push({ ...c, group: g.group, parent: i.title }));
        else out.push({ ...i, group: g.group });
    }));
    return out;
}

// Legacy flat export (flat list of all pages).
export const CUSTOM_NAVIGATION = flattenNav(NAV_GROUPS);
