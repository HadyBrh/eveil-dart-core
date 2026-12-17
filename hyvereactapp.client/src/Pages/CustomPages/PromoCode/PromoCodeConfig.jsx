import dayjs from 'dayjs';
import PromoCodeForm from './PromoCodeForm';
import PromoCodeFilter from './PromoCodeFilter';
import StatusChip from '../../../Components/ui/StatusChip';

// Status text (from the server) → chip color + label key
const STATUS = {
    Active: { color: 'success', key: 'PROMO_ACTIVE' },
    Scheduled: { color: 'info', key: 'PROMO_SCHEDULED' },
    Expired: { color: 'default', key: 'PROMO_EXPIRED' },
    Disabled: { color: 'warning', key: 'PROMO_DISABLED' },
};

const formatDiscount = (row) =>
    row.discountType === 'Percentage' ? `${Number(row.value)}%` : `$${Number(row.value).toFixed(2)}`;

export const PromoCodeConfig = {
    resourceName: 'PromoCode',
    title: 'PROMO_CODES',
    displayName: (row) => row.code,
    initialForm: {
        code: '',
        discountType: 'Percentage',
        value: '',
        startsAt: null,      // dayjs date objects while editing (the date pickers need them)
        expiresAt: null,
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/PromoCode/GetPaged',
        create: '/api/PromoCode/Add',
        update: '/api/PromoCode/Update',
        delete: '/api/PromoCode/Delete',
        restore: '/api/PromoCode/Restore',
        enableDisable: '/api/PromoCode/EnableDisable',
        base: '/api/PromoCode',
    },
    columns: (t) => [
        { id: 'code', label: t('CODE'), render: (row) => <code>{row.code}</code> },
        { id: 'value', label: t('DISCOUNT'), render: formatDiscount },
        { id: 'startsAt', label: t('VALID_FROM') },
        { id: 'expiresAt', label: t('VALID_UNTIL') },
        {
            id: 'status',
            label: t('STATUS'),
            render: (row) => {
                const s = STATUS[row.status] || STATUS.Disabled;
                return <StatusChip label={t(s.key)} color={s.color} />;
            },
        },
        { id: 'actions', label: t('ACTIONS'), minWidth: 200 },
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        const value = Number(formData.value);
        if (!formData.code?.trim()) errors.code = t('ERR_FIELD_REQUIRED', { field: t('CODE') });
        else if (!/^[A-Za-z0-9_-]{2,50}$/.test(formData.code.trim())) errors.code = t('ERR_PROMO_CODE_FORMAT');

        if (formData.value === '' || isNaN(value) || value <= 0) errors.value = t('ERR_PROMO_VALUE_POSITIVE');
        else if (formData.discountType === 'Percentage' && value > 100) errors.value = t('ERR_PROMO_PERCENT_MAX');

        if (!formData.startsAt?.isValid?.()) errors.startsAt = t('ERR_FIELD_REQUIRED', { field: t('VALID_FROM') });
        if (!formData.expiresAt?.isValid?.()) errors.expiresAt = t('ERR_FIELD_REQUIRED', { field: t('VALID_UNTIL') });
        else if (formData.startsAt?.isValid?.() && formData.expiresAt.isBefore(formData.startsAt, 'day'))
            errors.expiresAt = t('ERR_PROMO_DATES_ORDER');
        return errors;
    },
    // Form → server: dates become "2026-12-31", value becomes a real number
    transformSubmitData: (formData) => ({
        ...formData,
        code: formData.code.trim().toUpperCase(),
        value: Number(formData.value),
        startsAt: formData.startsAt.format('YYYY-MM-DD'),
        expiresAt: formData.expiresAt.format('YYYY-MM-DD'),
    }),
    // Server → form: "2026-12-31" becomes a dayjs date for the pickers
    transformEditData: (item) => ({
        id: item.id,
        code: item.code,
        discountType: item.discountType,
        value: item.value,
        startsAt: dayjs(item.startsAt),
        expiresAt: dayjs(item.expiresAt),
    }),
    getPagedPayload: (filterData, pageNumber, pageSize) => ({
        pageNumber,
        pageSize,
        search: filterData.search,
    }),
    formStructure: PromoCodeForm,
    filterStructure: PromoCodeFilter,
};
