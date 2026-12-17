/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import RegionForm from './RegionForm';
import RegionFilter from './RegionFilter';

export const RegionConfig = {
    resourceName: 'Region',
    initialForm: {
        name: '',
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Region/GetPaged',
        create: '/api/Region/Add',
        update: '/api/Region/Update',
        delete: '/api/Region/Delete',
        restore: '/api/Region/Restore',
        enableDisable: '/api/Region/EnableDisable',
        base: '/api/Region'
    },
    //getFormData: async () => {
    //    const response = await GetAction('/api/Region/GetFormData');
    //    return {
    //        countries: response.countries,
    //    };
    //},
    columns: (t) => [
        { id: 'name', label: t('NAME'), minWidth: 400 },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        if (!formData.name) errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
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
    formStructure: RegionForm,
    filterStructure: RegionFilter,
};