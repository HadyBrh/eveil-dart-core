import { useEffect } from 'react';
import { siteConfig } from './site';
import { shown, useLangStore } from './i18n';

// Sets the browser tab title: useTitle('Shop') → "Shop | Eveil d'Art"
// (pass a text that is already translated: useTitle(t('Shop')))
export function useTitle(title) {
    const lang = useLangStore(shown);
    useEffect(() => {
        document.title = title ? `${title} | ${siteConfig.name}` : siteConfig.name;
    }, [title, lang]);
}
