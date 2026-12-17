import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import HyvePage from '../../HyvePage';
import { LanguageConfig } from './LanguageConfig';
import BulkToggleActions from '../../../Components/BulkToggleActions';

/* Languages: the usual list + "Enable all / Disable all" in the page header. */
const LanguagePage = () => {
    const { t } = useTranslation();

    const config = useMemo(() => ({
        ...LanguageConfig,
        headerActions: ({ reload }) => (
            <BulkToggleActions
                reload={reload}
                enable={{
                    label: t('ENABLE_ALL_LANGUAGES', 'Enable all languages'),
                    endpoint: '/api/Language/EnableAll',
                    confirm: t('CONFIRM_ENABLE_ALL_LANGUAGES', 'Are you sure you want to enable all languages?'),
                    success: t('ALL_LANGUAGES_ENABLED', 'All languages enabled.'),
                }}
                disable={{
                    label: t('DISABLE_ALL_LANGUAGES', 'Disable all languages'),
                    endpoint: '/api/Language/DisableAll',
                    confirm: t('CONFIRM_DISABLE_ALL_LANGUAGES', 'Are you sure you want to disable all languages?'),
                    success: t('ALL_LANGUAGES_DISABLED', 'All languages disabled.'),
                }}
            />
        ),
    }), [t]);

    return <HyvePage config={config} />;
};

export default LanguagePage;
