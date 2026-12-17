import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import TranslateIcon from "@mui/icons-material/Translate";
import DevicesIcon from "@mui/icons-material/Devices";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import PlaceIcon from "@mui/icons-material/Place";
import HistoryIcon from "@mui/icons-material/History";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import MarkEmailReadIcon from "@mui/icons-material/MarkEmailRead";
import TuneIcon from "@mui/icons-material/Tune";
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LanguageSwitcher from "../../../Components/LanguageSwitcher";
import { BRAND } from "../../../Config/brand";
import "./HomePage.css";

// Public landing page (signed-out visitors). Replace the texts with your product's story.
const HomePage = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const year = new Date().getFullYear();

    // Scroll-triggered reveal for anything marked `.hs-reveal`.
    useEffect(() => {
        const els = document.querySelectorAll(".hs-reveal");
        if (!("IntersectionObserver" in window)) {
            els.forEach((el) => el.classList.add("hs-in"));
            return;
        }
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((e) => {
                    if (e.isIntersecting) {
                        e.target.classList.add("hs-in");
                        io.unobserve(e.target);
                    }
                });
            },
            { threshold: 0.12 }
        );
        els.forEach((el) => io.observe(el));
        return () => io.disconnect();
    }, []);

    const features = [
        { icon: <VerifiedUserIcon />, title: t("HOME_F_SECURITY_T", "Secure sign-in"), desc: t("HOME_F_SECURITY_D", "Passwords, one-time codes, two-step verification and protection against repeated attempts.") },
        { icon: <DevicesIcon />, title: t("HOME_F_SESSIONS_T", "Your devices, your control"), desc: t("HOME_F_SESSIONS_D", "See where you're signed in and sign out any device in one click.") },
        { icon: <PlaceIcon />, title: t("HOME_F_ADDRESSES_T", "Saved addresses"), desc: t("HOME_F_ADDRESSES_D", "Keep your addresses in one place and choose a default.") },
        { icon: <TranslateIcon />, title: t("HOME_F_LANG_T", "Multilingual"), desc: t("HOME_F_LANG_D", "Use the app in English or Arabic, with full right-to-left support.") },
        { icon: <AdminPanelSettingsIcon />, title: t("HOME_F_ADMIN_T", "Powerful administration"), desc: t("HOME_F_ADMIN_D", "Manage users, roles, settings, geography, currencies and content.") },
        { icon: <HistoryIcon />, title: t("HOME_F_AUDIT_T", "Full audit trail"), desc: t("HOME_F_AUDIT_D", "Every change and every sign-in is recorded and easy to review.") },
    ];

    const steps = [
        { icon: <PersonAddIcon />, title: t("HOME_S_SIGNUP_T", "Create your account"), desc: t("HOME_S_SIGNUP_D", "Sign up in less than a minute") },
        { icon: <MarkEmailReadIcon />, title: t("HOME_S_VERIFY_T", "Verify it's you"), desc: t("HOME_S_VERIFY_D", "Confirm your e-mail or phone") },
        { icon: <TuneIcon />, title: t("HOME_S_SETUP_T", "Set things up"), desc: t("HOME_S_SETUP_D", "Add your details and preferences") },
        { icon: <RocketLaunchIcon />, title: t("HOME_S_GO_T", "Get going"), desc: t("HOME_S_GO_D", "Everything you need, in one place") },
    ];

    const checklist = [
        { icon: <PersonAddIcon fontSize="small" />, text: t("HOME_CHECK_1", "Account created"), state: "is-done" },
        { icon: <MarkEmailReadIcon fontSize="small" />, text: t("HOME_CHECK_2", "E-mail verified"), state: "is-done" },
        { icon: <VerifiedUserIcon fontSize="small" />, text: t("HOME_CHECK_3", "Two-step verification on"), state: "is-active" },
        { icon: <RocketLaunchIcon fontSize="small" />, text: t("HOME_CHECK_4", "Ready to go"), state: "" },
    ];

    const goLogin = () => navigate("/login");

    return (
        <div className="hs-home">
            <div className="hs-top">
            <div className="hs-bg" aria-hidden="true">
                <span className="hs-orb hs-orb--1" />
                <span className="hs-orb hs-orb--2" />
                <span className="hs-grid-lines" />
            </div>

            {/* NAV */}
            <header className="hs-nav">
                <div className="hs-brand">
                    <img src={BRAND.logoMark} alt="" className="hs-brand-logo" />
                    <span className="hs-brand-name">{BRAND.appName}</span>
                </div>
                <div className="hs-nav-actions">
                    <LanguageSwitcher />
                    <button className="hs-btn hs-btn--ghost" onClick={goLogin}>
                        {t("HOME_SIGN_IN", "Sign in")}
                    </button>
                </div>
            </header>

            {/* HERO */}
            <section className="hs-hero">
                <div className="hs-hero-text">
                    <span className="hs-badge hs-reveal">{t("HOME_BADGE", "Welcome")}</span>
                    <h1 className="hs-reveal">
                        {t("HOME_TITLE_1", "Everything you need,")}{" "}
                        <span className="hs-accent">{t("HOME_TITLE_HL", "in one place")}</span>
                    </h1>
                    <p className="hs-lead hs-reveal">
                        {t("HOME_SUBTITLE", "A secure, multilingual platform with accounts, roles, settings and a complete admin back office — ready for your next product.")}
                    </p>
                    <div className="hs-cta hs-reveal">
                        <button className="hs-btn hs-btn--primary" onClick={goLogin}>
                            {t("HOME_GET_STARTED", "Get started")}
                            <ArrowForwardIcon className="hs-btn-arrow" fontSize="small" />
                        </button>
                        <a className="hs-btn hs-btn--soft" href="#features">
                            {t("HOME_EXPLORE", "See how it works")}
                        </a>
                    </div>

                    <div className="hs-trust hs-reveal">
                        <div className="hs-trust-item"><b>2FA</b><span>{t("HOME_TRUST_1", "Secure by default")}</span></div>
                        <div className="hs-trust-sep" />
                        <div className="hs-trust-item"><b>EN / عربي</b><span>{t("HOME_TRUST_2", "In your language")}</span></div>
                        <div className="hs-trust-sep" />
                        <div className="hs-trust-item"><b>{t("HOME_TRUST_3_B", "Web + Mobile")}</b><span>{t("HOME_TRUST_3", "One account")}</span></div>
                    </div>
                </div>

                <div className="hs-hero-visual hs-reveal">
                    <span className="hs-hero-glow" />
                    <div className="hs-hero-card hs-track-card">
                        <div className="hs-track-head">
                            <span className="hs-track-live">
                                <span className="hs-track-dot" />
                                {t("HOME_CHECK_TITLE", "Account setup")}
                            </span>
                            <span className="hs-track-id">75%</span>
                        </div>

                        <div className="hs-track-route">
                            <span className="hs-track-city">{t("HOME_CHECK_FROM", "Sign up")}</span>
                            <span className="hs-track-line"><span className="hs-track-progress" /></span>
                            <span className="hs-track-city">{t("HOME_CHECK_TO", "Ready")}</span>
                        </div>

                        <ul className="hs-track-steps">
                            {checklist.map((c, i) => (
                                <li className={`hs-track-step ${c.state}`} key={i}>
                                    <span className="hs-track-ic">{c.icon}</span>
                                    <span className="hs-track-txt">{c.text}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>
            </div>

            {/* FEATURES */}
            <section id="features" className="hs-section">
                <div className="hs-section-head hs-reveal">
                    <h2>{t("HOME_FEATURES_TITLE", "Built on solid foundations")}</h2>
                    <p>{t("HOME_FEATURES_SUB", "The essentials every product needs, done right from day one.")}</p>
                </div>
                <div className="hs-grid">
                    {features.map((f, i) => (
                        <div className="hs-card hs-reveal" key={i} style={{ "--d": `${i * 60}ms` }}>
                            <span className="hs-card-icon">{f.icon}</span>
                            <h3>{f.title}</h3>
                            <p>{f.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* HOW IT WORKS */}
            <section className="hs-section hs-steps-wrap">
                <div className="hs-section-head hs-reveal">
                    <h2>{t("HOME_STEPS_TITLE", "How to get started")}</h2>
                    <p>{t("HOME_STEPS_SUB", "Four simple steps and you're in.")}</p>
                </div>
                <div className="hs-steps">
                    {steps.map((s, i) => (
                        <div className="hs-step hs-reveal" key={i} style={{ "--d": `${i * 80}ms` }}>
                            <span className="hs-step-num">{i + 1}</span>
                            <span className="hs-step-icon">{s.icon}</span>
                            <h4>{s.title}</h4>
                            <p>{s.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* CTA BAND */}
            <section className="hs-band hs-reveal">
                <h2>{t("HOME_CTA_TITLE", "Already have an account?")}</h2>
                <p>{t("HOME_CTA_SUB", "Sign in to pick up right where you left off.")}</p>
                <button className="hs-btn hs-btn--light" onClick={goLogin}>
                    {t("HOME_SIGN_IN", "Sign in")}
                    <ArrowForwardIcon className="hs-btn-arrow" fontSize="small" />
                </button>
            </section>

            {/* FOOTER */}
            <footer className="hs-footer">
                <div className="hs-brand">
                    <img src={BRAND.logoMark} alt="" className="hs-brand-logo" />
                    <span className="hs-brand-name">{BRAND.appName}</span>
                </div>
                <div className="hs-footer-meta">
                    <span className="hs-footer-copy">© {year} {BRAND.appName}. {t("HOME_RIGHTS", "All rights reserved.")}</span>
                    {BRAND.developerName && (
                        <span className="hs-footer-credit">
                            {t("HOME_DEVELOPED_BY", "Developed by")}{" "}
                            <a href={BRAND.developerUrl} target="_blank" rel="noreferrer" className="hs-dev-link">
                                {BRAND.developerName}
                            </a>
                        </span>
                    )}
                </div>
            </footer>
        </div>
    );
};

export default HomePage;
