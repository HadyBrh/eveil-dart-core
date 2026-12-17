import { Link } from 'react-router-dom';
import { useTitle } from '../lib/useTitle';
import { useT } from '../lib/i18n';

// Shown for unknown addresses, and by pages that couldn't find what was asked for.
// (title / message passed in are already translated)
export default function NotFoundPage({ title, message }) {
    const { t } = useT();
    useTitle(t('Not found'));

    return (
        <div className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:px-6 tw:py-24 tw:text-center">
            <h1 className="tw:font-serif tw:text-2xl tw:text-foreground">{title || t("We couldn't find that page")}</h1>
            <p className="tw:text-foreground/70">{message || t('The link may be out of date, or the page may have moved.')}</p>
            <Link to="/products" className="tw:text-accent tw:underline">{t('Back to the shop')}</Link>
        </div>
    );
}
