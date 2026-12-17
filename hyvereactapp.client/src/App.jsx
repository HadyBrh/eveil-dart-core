import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { rememberReason } from './Services/authSession';
import Login from './Pages/DefaultPages/Login';
import Register from './Pages/DefaultPages/Register';
import SidebarLayout from './Layouts/SidebarLayout';
import LoadingBackdrop from './Components/LoadingBackdrop';
import BusyOverlay from './Components/BusyOverlay';
import RoleRoute from './Components/RoleRoute';
import StaffOnlyShell from './Components/StaffOnlyShell';
import { ADMIN_ROLES } from './Utilities/roles';
import { useUser } from './Context/UserContext';
import { SnackbarProvider } from './Components/SnackbarProvider';
import { setSiteTimeZone } from './Components/ui/cells';
import { primePhoneCountries } from './Hooks/usePhoneCountries';
import ContactUndoPage from './Pages/DefaultPages/ContactUndoPage';
import PasswordCancelPage from './Pages/DefaultPages/PasswordCancelPage';
import CountrySettingPage from './Pages/CustomPages/CountrySetting/CountrySettingPage';
import CategoryPage from './Pages/CustomPages/Category/CategoryPage';
import ColorPage from './Pages/CustomPages/Color/ColorPage';
import PromoCodePage from './Pages/CustomPages/PromoCode/PromoCodePage';
import ProductPage from './Pages/CustomPages/Product/ProductPage';
import OrderPage from './Pages/CustomPages/Order/OrderPage';
import NewOrderPage from './Pages/CustomPages/Order/NewOrderPage';
import ReportsPage from './Pages/CustomPages/Reports/ReportsPage';
import SiteContentPage from './Pages/CustomPages/SiteContent/SiteContentPage';
import NewsletterPage from './Pages/CustomPages/Newsletter/NewsletterPage';
import ReviewPage from './Pages/CustomPages/Review/ReviewPage';
import InstagramPage from './Pages/CustomPages/Instagram/InstagramPage';
import ShopAboutPage from './Shop/pages/AboutPage';

// Pages
import UserAddresssPage from './Pages/DefaultPages/UserAddress/UserAddressPage';
import UsersPage from './Pages/DefaultPages/User/UserPage';
import CurrencyPage from './Pages/DefaultPages/Currency/CurrencyPage';
import RegionPage from './Pages/DefaultPages/Region/RegionPage';
import CountryPage from './Pages/DefaultPages/Country/CountryPage';
import StatePage from './Pages/DefaultPages/State/StatePage';
import CityPage from './Pages/DefaultPages/City/CityPage';
import AreaPage from './Pages/DefaultPages/Area/AreaPage';
import DashboardRouter from './Pages/DefaultPages/DashboardRouter';
import SettingsPage from './Pages/DefaultPages/Setting/SettingPage';
import ProfilePage from './Pages/DefaultPages/Profile/ProfilePage';
import PreferencesPage from './Pages/DefaultPages/Preferences/PreferencesPage';
import MyAddressesPage from './Pages/DefaultPages/MyAccount/MyAddressesPage';
import LanguagePage from './Pages/DefaultPages/Language/LanguagePage';
import LocalizationPage from './Pages/DefaultPages/Localization/LocalizationPage';
import AuditLogPage from './Pages/DefaultPages/AuditLog/AuditLogPage';
import VerificationPage from './Pages/DefaultPages/VerificationPage';
import LoginAuditPage from './Pages/DefaultPages/LoginAudit/LoginAuditPage';
import SliderPage from './Pages/DefaultPages/Slider/SliderPage';
import SliderActionDefinitionPage from './Pages/DefaultPages/SliderActionDefinition/SliderActionDefinitionPage';

// Shop (public storefront)
import ShopLayout from './Shop/components/ShopLayout';
import ShopHomePage from './Shop/pages/HomePage';
import ShopProductsPage from './Shop/pages/ProductsPage';
import ShopProductDetailPage from './Shop/pages/ProductDetailPage';
import ShopSearchPage from './Shop/pages/SearchPage';
import ShopContactPage from './Shop/pages/ContactPage';
import ShopNotFoundPage from './Shop/pages/NotFoundPage';
import ShopCartPage from './Shop/pages/CartPage';
import ShopCheckoutPage from './Shop/pages/CheckoutPage';
import ShopCheckoutSuccessPage from './Shop/pages/CheckoutSuccessPage';
import ShopAccountPage from './Shop/pages/AccountPage';
import ShopAccountDetailsPage from './Shop/pages/AccountDetailsPage';
import ShopLoginPage from './Shop/pages/ShopLoginPage';
import ShopSignupPage from './Shop/pages/ShopSignupPage';
import ShopTrackOrderPage from './Shop/pages/TrackOrderPage';
import ShopWishlistPage from './Shop/pages/WishlistPage';

axios.defaults.withCredentials = true;

function App() {
    const { refreshUser, clearUser } = useUser();
    const [isAuthenticated, setIsAuthenticated] = useState(null);
    // Why the session ended (from the server), shown on the login page.
    const [authReason, setAuthReason] = useState(null);

    useEffect(() => {
        // Both questions go out together (one wait instead of two). The site time zone (Settings)
        // must be known before any page shows a date → the app renders once both answered.
        const tz = axios.get('/api/Setting/Public')
            .then((r) => { setSiteTimeZone(r?.data?.timeZone); primePhoneCountries(r?.data); })
            .catch(() => {});
        const me = axios.get('/api/account/me');
        me.catch(() => {}); // handled in fetchUserData (avoids an "unhandled rejection" meanwhile)
        tz.finally(() => fetchUserData(me));
    }, []);

    const fetchUserData = async (request) => {
        try {
            const res = await (request || axios.get('/api/account/me'));
            if (res.data) {
                setIsAuthenticated(true);
                setAuthReason(null);
            } else {
                setAuthReason(res.headers?.['x-auth-reason'] || null);
                rememberReason(res.headers?.['x-auth-reason']);
                setIsAuthenticated(false);
            }
        } catch (error) {
            console.log(error);
            setIsAuthenticated(false);
        }
    };

    const handleLoginSuccess = async () => {
        // Load WHO signed in first, so the next page (shop account / staff dashboard) checks the new person.
        await refreshUser();
        await fetchUserData();
    };

    const handleLogout = () => {
        clearUser();
        setIsAuthenticated(false);
    };

    const PrivateRoute = ({ children }) => {
        if (isAuthenticated === null) return <LoadingBackdrop />;
        // Signed out (e.g. opened a link from an e-mail / text message): sign in, then come back here.
        // eslint-disable-next-line react-hooks/rules-of-hooks
        const loc = useLocation();
        const q = new URLSearchParams();
        if (authReason) q.set('reason', authReason);
        if (loc.pathname && loc.pathname !== '/') q.set('next', loc.pathname + loc.search);
        const next = q.toString() ? `?${q.toString()}` : '';
        return isAuthenticated ? children : <Navigate to={`/login${next}`} replace />;
    };

    // Authenticated AND staff-only. Customers hitting these are bounced to their dashboard.
    const AdminRoute = ({ children }) => (
        <PrivateRoute>
            <RoleRoute allow={ADMIN_ROLES}>{children}</RoleRoute>
        </PrivateRoute>
    );

    const PublicRoute = ({ children }) => {
        if (isAuthenticated === null) return <LoadingBackdrop />;
        if (!isAuthenticated) return children;
        // Already signed in → go where the page asked to send us (e.g. back to the shop checkout).
        const n = new URLSearchParams(window.location.search).get('next') || '';
        return <Navigate to={n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard'} replace />;
    };

    if (isAuthenticated === null) return <LoadingBackdrop />;

    return (
        <SnackbarProvider>
            <BrowserRouter>
                <Routes>
                    {/* Shop — open to everyone */}
                    <Route path="/" element={<ShopLayout />}>
                        <Route index element={<ShopHomePage />} />
                        <Route path="products" element={<ShopProductsPage />} />
                        <Route path="products/:slug" element={<ShopProductDetailPage />} />
                        <Route path="search" element={<ShopSearchPage />} />
                        <Route path="contact" element={<ShopContactPage />} />
                        <Route path="cart" element={<ShopCartPage />} />
                        <Route path="checkout" element={<ShopCheckoutPage />} />
                        <Route path="checkout/success" element={<ShopCheckoutSuccessPage />} />
                        <Route path="account" element={<ShopAccountPage />} />
                        <Route path="account/details" element={<ShopAccountDetailsPage />} />
                        <Route path="account/login" element={<ShopLoginPage onLoginSuccess={handleLoginSuccess} />} />
                        <Route path="account/signup" element={<ShopSignupPage onLoginSuccess={handleLoginSuccess} />} />
                        <Route path="track-order" element={<ShopTrackOrderPage />} />
                        <Route path="about" element={<ShopAboutPage />} />
                        <Route path="wishlist" element={<ShopWishlistPage />} />
                        <Route path="*" element={<ShopNotFoundPage />} />
                    </Route>
                    <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
                    {/* "Not you? Undo" link from the contact-change security alert (signed in or out) */}
                    <Route path="/contact-undo" element={<ContactUndoPage />} />
                    {/* "Not me — cancel" link from the password-change security alert */}
                    <Route path="/password-cancel" element={<PasswordCancelPage />} />
                    <Route path="/login" element={<PublicRoute><Login onLoginSuccess={handleLoginSuccess} /></PublicRoute>} />
                    <Route path="/register" element={<PublicRoute><Register onLoginSuccess={handleLoginSuccess} /></PublicRoute>} />
                    <Route path="/verify" element={<PublicRoute><VerificationPage onLoginSuccess={handleLoginSuccess} /></PublicRoute>} />

                    {/* Main layout with sidebar — staff only (customers are sent to /account) */}
                    <Route path="/" element={<PrivateRoute><StaffOnlyShell><SidebarLayout onLogout={handleLogout} /></StaffOnlyShell></PrivateRoute>}>
                        {/* Shared: renders the admin or customer home based on role */}
                        <Route path="dashboard" element={<PrivateRoute><DashboardRouter /></PrivateRoute>} />

                        {/* Self-service (any authenticated user) */}
                        <Route path="profile" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
                        <Route path="preferences" element={<PrivateRoute><PreferencesPage /></PrivateRoute>} />
                        <Route path="my-addresses" element={<PrivateRoute><MyAddressesPage /></PrivateRoute>} />

                        {/* Staff-only (admin back office) */}
                        <Route path="users" element={<AdminRoute><UsersPage /></AdminRoute>} />
                        <Route path="userAddress/:id" element={<AdminRoute><UserAddresssPage /></AdminRoute>} />
                        <Route path="currencies" element={<AdminRoute><CurrencyPage /></AdminRoute>} />
                        <Route path="regions" element={<AdminRoute><RegionPage /></AdminRoute>} />
                        <Route path="countries" element={<AdminRoute><CountryPage /></AdminRoute>} />
                        <Route path="states" element={<AdminRoute><StatePage /></AdminRoute>} />
                        <Route path="cities" element={<AdminRoute><CityPage /></AdminRoute>} />
                        <Route path="areas" element={<AdminRoute><AreaPage /></AdminRoute>} />
                        <Route path="settings" element={<AdminRoute><SettingsPage /></AdminRoute>} />
                        <Route path="auditLogs" element={<AdminRoute><AuditLogPage /></AdminRoute>} />
                        <Route path="loginAudit" element={<AdminRoute><LoginAuditPage /></AdminRoute>} />
                        <Route path="languages" element={<AdminRoute><LanguagePage /></AdminRoute>} />
                        <Route path="localization" element={<AdminRoute><LocalizationPage /></AdminRoute>} />
                        <Route path="sliderActionDefinition" element={<AdminRoute><SliderActionDefinitionPage /></AdminRoute>} />
                        <Route path="sliders" element={<AdminRoute><SliderPage /></AdminRoute>} />
                        <Route path="countrySettings" element={<AdminRoute><CountrySettingPage /></AdminRoute>} />
                        {/* Store */}
                        <Route path="categories" element={<AdminRoute><CategoryPage /></AdminRoute>} />
                        <Route path="colors" element={<AdminRoute><ColorPage /></AdminRoute>} />
                        <Route path="promoCodes" element={<AdminRoute><PromoCodePage /></AdminRoute>} />
                        <Route path="catalog" element={<AdminRoute><ProductPage /></AdminRoute>} />
                        <Route path="orders" element={<AdminRoute><OrderPage /></AdminRoute>} />
                        <Route path="orders/new" element={<AdminRoute><NewOrderPage /></AdminRoute>} />
                        <Route path="reports" element={<AdminRoute><ReportsPage /></AdminRoute>} />
                        <Route path="homepage" element={<AdminRoute><SiteContentPage /></AdminRoute>} />
                        <Route path="newsletter" element={<AdminRoute><NewsletterPage /></AdminRoute>} />
                        <Route path="reviews" element={<AdminRoute><ReviewPage /></AdminRoute>} />
                        <Route path="instagram" element={<AdminRoute><InstagramPage /></AdminRoute>} />
                    </Route>
                </Routes>
            </BrowserRouter>
            <BusyOverlay />
        </SnackbarProvider>
    );
}

export default App;
