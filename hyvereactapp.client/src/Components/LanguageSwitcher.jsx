import React, { useState, useEffect } from "react";
import { IconButton, Menu, MenuItem, ListItemIcon, ListItemText } from "@mui/material";
import TranslateIcon from "@mui/icons-material/Translate";
import ReactCountryFlag from "react-country-flag";
import { useTranslation } from "react-i18next";
import { useLanguages } from "../Context/LanguageContext";

export default function LanguageSwitcher() {
    const { i18n } = useTranslation();
    const { languages, loading } = useLanguages();
    const [anchorEl, setAnchorEl] = useState(null);

    useEffect(() => {
        const savedLang = getCookie("lang");
        if (savedLang) {
            i18n.changeLanguage(savedLang);
            document.body.dir = savedLang === "ar" ? "rtl" : "ltr";
        }
    }, []);

    const openMenu = (e) => setAnchorEl(e.currentTarget);
    const closeMenu = () => setAnchorEl(null);

    const changeLanguage = (lang) => {
        i18n.changeLanguage(lang);
        document.body.dir = lang === "ar" ? "rtl" : "ltr";
        setCookie("lang", lang, 365);
        closeMenu();
    };

    function setCookie(name, value, days) {
        const expires = new Date(Date.now() + days * 864e5).toUTCString();
        document.cookie = `${name}=${value}; expires=${expires}; path=/`;
    }

    function getCookie(name) {
        return document.cookie
            .split("; ")
            .find((row) => row.startsWith(name + "="))
            ?.split("=")[1];
    }

    if (loading) return null;

    // Nothing to switch between with 0 or 1 language — hide the control entirely.
    if (!languages || languages.length < 2) return null;

    return (
        <>
            <IconButton onClick={openMenu}>
                <TranslateIcon />
            </IconButton>

            <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={closeMenu}>
                {languages.map(lang => (
                    <MenuItem key={lang.id} onClick={() => changeLanguage(lang.code)}>
                        <ListItemIcon>
                            <ReactCountryFlag
                                countryCode={lang.code === "ar" ? "SA" : "US"}
                                svg
                                style={{ fontSize: "1.4rem" }}
                            />
                        </ListItemIcon>
                        <ListItemText primary={lang.name} />
                    </MenuItem>
                ))}
            </Menu>
        </>
    );
}
