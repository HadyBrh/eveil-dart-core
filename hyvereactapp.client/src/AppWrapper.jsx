import React, { useEffect, useMemo } from "react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { CacheProvider } from "@emotion/react";
import { cacheFor } from "./RTL";
import { useTranslation } from "react-i18next";
import { buildMuiTheme } from "./themes/muiTheme";
import { ConfirmProvider } from "./Components/ConfirmDialog";

// The app has one look: light (themes/theme.css, `:root[data-theme="default"]`; main.jsx sets it
// before the first paint). The old "dark theme" choice saved in the browser is no longer used.
try { localStorage.removeItem("app-theme-v2"); } catch { /* private mode */ }

export default function AppWrapper({ children }) {
    const { i18n } = useTranslation();
    const isRTL = i18n.language === "ar";

    // buildMuiTheme reads the light theme's CSS tokens; rebuilt only for the text direction.
    const muiTheme = useMemo(() => buildMuiTheme(isRTL), [isRTL]);

    useEffect(() => {
        document.body.dir = isRTL ? "rtl" : "ltr";
        document.documentElement.dir = isRTL ? "rtl" : "ltr";
        document.documentElement.lang = isRTL ? "ar" : "en";
    }, [isRTL]);

    // The same component tree in both languages (only the style cache changes): switching
    // English ↔ Arabic keeps the app mounted — no reload of the user, settings and menus.
    return (
        <CacheProvider value={cacheFor(isRTL)}>
            <ThemeProvider theme={muiTheme}>
                <CssBaseline enableColorScheme />
                <ConfirmProvider>{children}</ConfirmProvider>
            </ThemeProvider>
        </CacheProvider>
    );
}
