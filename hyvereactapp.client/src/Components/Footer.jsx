import React from "react";
import { useTranslation } from "react-i18next";
import { BRAND } from "../Config/brand";
import "./Footer.css";

/**
 * Site-wide footer. Themed via the global `--app-*` tokens so it adapts to the
 * active light/dark theme on every page. Name, logo and credit come from Config/brand.js.
 */
const Footer = ({ compact = false }) => {
    const { t } = useTranslation();
    const year = new Date().getFullYear();

    return (
        <footer className={`app-footer${compact ? " app-footer--compact" : ""}`}>
            <div className="app-footer-brand">
                <img src={BRAND.logoMark} alt="" className="app-footer-logo" />
                <span className="app-footer-name">{BRAND.appName}</span>
            </div>
            <div className="app-footer-meta">
                <span className="app-footer-copy">
                    © {year} {BRAND.appName}. {t("HOME_RIGHTS", "All rights reserved.")}
                </span>
                {BRAND.developerName && (
                    <span className="app-footer-credit">
                        {t("HOME_DEVELOPED_BY", "Developed by")}{" "}
                        <a
                            href={BRAND.developerUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="app-footer-dev"
                        >
                            {BRAND.developerName}
                        </a>
                    </span>
                )}
            </div>
        </footer>
    );
};

export default Footer;
