/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import LanguageForm from './LanguageForm';
import LanguageFilter from './LanguageFilter';

export const LanguageConfig = {
    resourceName: 'Language',
    initialForm: {
        name: '',
        code: '',
        longCode: '',
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Language/GetPaged',
        create: '/api/Language/Add',
        update: '/api/Language/Update',
        delete: '/api/Language/Delete',
        restore: '/api/Language/Restore',
        enableDisable: '/api/Language/EnableDisable',
        base: '/api/Language'
    },
    getFormData: async () => {
        const response = await GetAction('/api/Language/GetFormData');
        return {
            //countries: response.countries,
        };
    },
    columns: (t) => [
        { id: 'name', label: t('NAME'), minWidth: 100 },
        { id: 'code', label: t('CODE'), minWidth: 100 },
        { id: 'longCode', label: t('LANGUAGE_CODE'), minWidth: 100 },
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
        if (!formData.longCode) errors.longCode = t('ERR_FIELD_REQUIRED', { field: t('LANGUAGE_CODE') });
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
            longCode: item.longCode,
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
    formStructure: LanguageForm,
    filterStructure: LanguageFilter,
};