/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import AreaForm from './AreaForm';
import AreaFilter from './AreaFilter';

export const AreaConfig = {
    resourceName: 'Area',
    initialForm: {
        name: '',
        latitude: '',
        longitude: '',
        countryId: '',
        stateId: '',
        cityId: '',
    },
    initialFilter: {
        search: '',
        countryId: '',
        stateId: '',
        cityId: '',
    },
    apiEndpoints: {
        getPaged: '/api/Area/GetPaged',
        create: '/api/Area/Add',
        update: '/api/Area/Update',
        delete: '/api/Area/Delete',
        restore: '/api/Area/Restore',
        enableDisable: '/api/Area/EnableDisable',
        base: '/api/Area'
    },
    getFormData: async () => {
        const response = await GetAction('/api/Area/GetFormData');
        return {
            countries: response.countries,
        };
    },
    columns: (t) => [
        { id: 'name', label: t('NAME'), minWidth: 100 },
        { id: 'cityName', label: t('CITY'), minWidth: 100 },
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
        if (!formData.cityId) errors.city = t('ERR_FIELD_REQUIRED', { field: t('CITY') });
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
            cityId: item.cityId,
            selectedCountry: selectedCountry || null,
            states: [],
            selectedState: null,
            cities: [],
            selectedCity: null,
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
        if (filterData.cityId) { payload.cityId = filterData.cityId; }

        return payload;
    },
    formStructure: AreaForm,
    filterStructure: AreaFilter,
};