import { useT } from '../lib/i18n';

// Pulsing logo while a page loads its data.
export default function LoadingIndicator() {
    const { t } = useT();
    return (
        <div className="tw:flex tw:min-h-[50vh] tw:items-center tw:justify-center">
            <img src="/logo.png" alt={t('Loading')} width={100} height={94} className="tw:h-14 tw:w-auto tw:animate-pulse-loading" />
        </div>
    );
}
