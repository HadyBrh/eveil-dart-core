/* eslint-disable no-unreachable */
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import CurrencyForm from './CurrencyForm';
import CurrencyFilter from './CurrencyFilter';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale(navigator.language || 'en');

export const CurrencyConfig = {
    resourceName: 'Currency',
    initialForm: {
        name: '',
        code: '',
        symbol: '',
        toUSDRate: '',
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Currency/GetPaged',
        create: '/api/Currency/Add',
        update: '/api/Currency/Update',
        delete: '/api/Currency/Delete',
        restore: '/api/Currency/Restore',
        enableDisable: '/api/Currency/EnableDisable',
        base: '/api/Currency'
    },
    //getFormData: async () => {
    //    const response = await GetAction('/api/Currency/GetFormData');
    //    return {
    //        countries: response.countries,
    //    };
    //},
    columns: (t) => [
        { id: 'name', label: t('NAME') },
        { id: 'code', label: t('CODE') },
        { id: 'symbol', label: t('SYMBOL') },
        { id: 'toUSDRate', label: t('TO_USD_RATE') },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        if (!formData.name) errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
        if (!formData.code) errors.code = t('ERR_FIELD_REQUIRED', { field: t('CODE') });
        if (!formData.symbol) errors.symbol = t('ERR_FIELD_REQUIRED', { field: t('SYMBOL') });
        if (formData.toUSDRate === undefined || formData.toUSDRate === null || formData.toUSDRate === '') { errors.toUSDRate = t('ERR_FIELD_REQUIRED', { field: t('TO_USD_RATE') }); } else if (isNaN(formData.toUSDRate)) { errors.toUSDRate = t('ERR_TO_USD_VALID_NUMBER'); }
        return errors;
    },
    //transformSubmitData: (formData) => ({
    //    ...formData,
    //    dateOfBirth: formData.dateOfBirth?.format('YYYY-MM-DD'),
    //    phoneNumberCode: formData.phoneNumberCode,
    //    phoneNumber: formatPhoneNumber(formData.phoneNumber),
    //    phoneNumberWithCode: formatPhoneNumberIntl(formData.phoneNumber),
    //    countryId: formData.countryId
    //}),
    transformEditData: (item) => {
        return {
            id: item.id,
            name: item.name,
            code: item.code,
            symbol: item.symbol,
            toUSDRate: item.toUSDRate,
        };
    },
    getPagedPayload: (filterData, pageNumber, pageSize) => {
        const payload = {
            pageNumber,
            pageSize,
            search: filterData.search,
        };

        return payload;
    },
    formStructure: CurrencyForm,
    filterStructure: CurrencyFilter,
};