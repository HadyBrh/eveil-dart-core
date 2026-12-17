import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import ar from './locales/ar';
import { loadSiteContent } from './content';

/*
  The shop in English or Arabic. (The admin dashboard has its own language switch.)

  Every text in the shop is written in English and wrapped in t():

      const { t, lang, pick } = useT();
      t('Add to cart')                    → "أضف إلى السلة" in Arabic
      t('Only {n} left', { n: 3 })        → "{n}" is filled in
      pick(product, 'name')               → product.nameAr in Arabic (when the admin filled it in), else product.name

  The Arabic for each English sentence lives in lib/locales/ — a sentence that isn't there
  yet simply shows in English, so nothing ever breaks.

  The admin can turn the Arabic version off (Dashboard → Store → Homepage → "Arabic version").
  Then everyone sees English and the "ع" button is hidden; a visitor's choice is kept for
  when it's turned back on.
*/
export const useLangStore = create(
    persist(
        (set) => ({
            lang: 'en',
            arabicOff: false,               // from the server, never saved on the device
            setLang: (lang) => set({ lang: lang === 'ar' ? 'ar' : 'en' }),
        }),
        { name: 'eveil-dart-lang', partialize: (s) => ({ lang: s.lang }) },
    ),
);

// The language actually shown
export const shown = (s) => (s.arabicOff ? 'en' : s.lang);
export const useArabicAvailable = () => useLangStore((s) => !s.arabicOff);

const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m)) : text);

// Works outside React too (e.g. error messages built in lib/api.js)
export const translate = (text, vars) => {
    const lang = shown(useLangStore.getState());
    return fill(lang === 'ar' ? ar[text] ?? text : text, vars);
};

// Arabic version of a field from the server ("nameAr"), when there is one
export const pickField = (obj, field, lang) => (lang === 'ar' && obj?.[`${field}Ar`]) || obj?.[field];

export function useT() {
    const lang = useLangStore(shown);
    const isAr = lang === 'ar';
    return {
        lang,
        isAr,
        dir: isAr ? 'rtl' : 'ltr',
        t: (text, vars) => fill(isAr ? ar[text] ?? text : text, vars),
        pick: (obj, field) => pickField(obj, field, lang),
    };
}

// <html lang="ar" dir="rtl"> while the shop is in Arabic (screen readers, browser fonts).
// Also reads the admin's "Arabic version" switch.
export function useDocumentLanguage() {
    const lang = useLangStore(shown);
    useEffect(() => {
        loadSiteContent().then((c) => useLangStore.setState({ arabicOff: !!c?.hideArabic }));
    }, []);
    useEffect(() => {
        const html = document.documentElement;
        const before = { lang: html.lang, dir: html.dir };
        html.lang = lang;
        html.dir = lang === 'ar' ? 'rtl' : 'ltr';
        return () => { html.lang = before.lang; html.dir = before.dir; };
    }, [lang]);
}
