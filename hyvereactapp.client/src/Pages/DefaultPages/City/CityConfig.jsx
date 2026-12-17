/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction, PostAction } from '../../../Services/ApiService';
import CityForm from './CityForm';
import CityFilter from './CityFilter';

export const CityConfig = {
    resourceName: 'City',
    initialForm: {
        name: '',
        latitude: '',
        longitude: '',
        countryId: '',
        stateId: '',
    },
    initialFilter: {
        search: '',
        countryId: '',
        stateId: '',
    },
    apiEndpoints: {
        getPaged: '/api/City/GetPaged',
        create: '/api/City/Add',
        update: '/api/City/Update',
        delete: '/api/City/Delete',
        restore: '/api/City/Restore',
        enableDisable: '/api/City/EnableDisable',
        base: '/api/City'
    },
    getFormData: async () => {
        const response = await GetAction('/api/City/GetFormData');
        return {
            countries: response.countries,
        };
    },
    columns: (t) => [
        { id: 'name', label: t('NAME'), minWidth: 100 },
        { id: 'stateName', label: t('STATE'), minWidth: 100 },
        { id: 'countryName', label: t('COUNTRY'), minWidth: 100 },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        if (!formData.name) errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
        if (!formData.countryId) errors.country = t('ERR_FIELD_REQUIRED', { field: t('COUNTRY') });
        if (!formData.stateId) errors.state = t('ERR_FIELD_REQUIRED', { field: t('STATE') });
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
    transformEditData: (item, auxData) => {
        const selectedCountry = auxData.countries.find(c => c.id === item.countryId);

        return {
            id: item.id,
            name: item.name,
            latitude: item.latitude,
            longitude: item.longitude,
            countryId: item.countryId,
            stateId: item.stateId,
            selectedCountry: selectedCountry || null,
            states: [],
            selectedState: null
        };
    },
    getPagedPayload: (filterData, pageNumber, pageSize) => {
        const payload = {
            pageNumber,
            pageSize,
            search: filterData.search,
        };
        if (filterData.countryId) { payload.countryId = filterData.countryId; }
        if (filterData.stateId) { payload.stateId = filterData.stateId; }

        return payload;
    },
    formStructure: CityForm,
    filterStructure: CityFilter,
};