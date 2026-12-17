/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import StateForm from './StateForm';
import StateFilter from './StateFilter';

export const StateConfig = {
    resourceName: 'State',
    initialForm: {
        name: '',
        code: '',
        latitude: '',
        longitude: '',
        countryId: '',
    },
    initialFilter: {
        search: '',
        countryId: '',
    },
    apiEndpoints: {
        getPaged: '/api/State/GetPaged',
        create: '/api/State/Add',
        update: '/api/State/Update',
        delete: '/api/State/Delete',
        restore: '/api/State/Restore',
        enableDisable: '/api/State/EnableDisable',
        base: '/api/State'
    },
    getFormData: async () => {
        const response = await GetAction('/api/State/GetFormData');
        return {
            countries: response.countries,
        };
    },
    columns: (t) => [
        { id: 'name', label: t('NAME'), minWidth: 100 },
        { id: 'code', label: t('CODE'), minWidth: 100 },
        { id: 'countryName', label: t('COUNTRY'), minWidth: 100 },
        //{ id: 'countryName', label: 'Country', render: (row) => row.country?.name || '-', minWidth: 100 },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData, audData, t) => {
        const errors = {};
        if (!formData.name) errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
        if (!formData.code) errors.code = t('ERR_FIELD_REQUIRED', { field: t('CODE') });
        if (!formData.countryId) errors.country = t('ERR_FIELD_REQUIRED', { field: t('COUNTRY') });
        if (formData.latitude && isNaN(formData.latitude)) errors.latitude = t('ERR_LATITUDE_VALID_NUMBER');
        if (formData.longitude && isNaN(formData.longitude)) errors.longitude = t('ERR_LONGITUDE_VALID_NUMBER');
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
            latitude: item.latitude,
            longitude: item.longitude,
            countryId: item.countryId,
        };
    },
    getPagedPayload: (filterData, pageNumber, pageSize) => {
        const payload = {
            pageNumber,
            pageSize,
            search: filterData.search,
        };
        if (filterData.countryId) {
            payload.countryId = filterData.countryId;
        }

        return payload;
    },
    formStructure: StateForm,
    filterStructure: StateFilter,
};