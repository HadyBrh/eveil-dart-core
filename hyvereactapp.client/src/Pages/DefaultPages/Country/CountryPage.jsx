import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import HyvePage from '../../HyvePage';
import { CountryConfig } from './CountryConfig';
import BulkToggleActions from '../../../Components/BulkToggleActions';
import { Clock as LuClock } from 'lucide-react';

/* Countries: the usual list + "Update time zones" and "Enable all / Disable all" in the page header. */
const CountryPage = () => {
    const { t } = useTranslation();

    const config = useMemo(() => ({
        ...CountryConfig,
        headerActions: ({ reload }) => (
            <BulkToggleActions
                reload={reload}
                extra={[{
                    key: 'tz',
                    icon: <LuClock />,
                    label: t('UPDATE_TIMEZONES', 'Update time zones'),
                    endpoint: 'api/Country/UpdateTimeZones',
                    success: t('TIMEZONES_UPDATED', 'Time zones updated.'),
                }]}
                enable={{
                    label: t('ENABLE_ALL_COUNTRIES', 'Enable all countries'),
                    endpoint: '/api/Country/EnableAll',
                    confirm: t('CONFIRM_ENABLE_ALL_COUNTRIES', 'Are you sure you want to enable all countries?'),
                    success: t('ALL_COUNTRIES_ENABLED', 'All countries enabled.'),
                }}
                disable={{
                    label: t('DISABLE_ALL_COUNTRIES', 'Disable all countries'),
                    endpoint: '/api/Country/DisableAll',
                    confirm: t('CONFIRM_DISABLE_ALL_COUNTRIES', 'Are you sure you want to disable all countries?'),
                    success: t('ALL_COUNTRIES_DISABLED', 'All countries disabled.'),
                }}
            />
        ),
    }), [t]);

    return <HyvePage config={config} />;
};

export default CountryPage;
