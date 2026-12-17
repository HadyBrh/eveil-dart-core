import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import './themes/theme.css';
import './themes/ui.css';
import './Layouts/layout.css';
import App from './App.jsx';
import './i18n/i18n';
import i18n from "i18next";
import { LanguageProvider } from './Context/LanguageContext';
import { UserProvider } from './Context/UserContext.jsx';
import AppWrapper from './AppWrapper';

// The app has one look (light). Set before the first paint so the colour tokens resolve (no flash).
document.documentElement.setAttribute('data-theme', 'default');
document.body.dir = i18n.language === "ar" ? "rtl" : "ltr";

createRoot(document.getElementById('root')).render(
    <UserProvider>
        <LanguageProvider>
            <AppWrapper>
                <App />
            </AppWrapper>
        </LanguageProvider>
    </UserProvider>
);
