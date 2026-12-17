/* eslint-disable no-unreachable */

import { GetAction } from '../../../Services/ApiService';
import CountrySettingForm from './CountrySettingForm';
import CountrySettingFilter from './CountrySettingFilter';

export const CountrySettingConfig = {
    resourceName: 'Country Setting',
    initialForm: {
        countryId: null,
        languageIds: [],
    },
    initialFilter: {
        countryId: null,
        languageIds: [],
    },
    apiEndpoints: {
        getPaged: '/api/CountrySetting/GetPaged',
        create: '/api/CountrySetting/Add',
        update: '/api/CountrySetting/Update',
        delete: '/api/CountrySetting/Delete',
        restore: '/api/CountrySetting/Restore',
        enableDisable: '/api/CountrySetting/EnableDisable',
        base: '/api/CountrySetting'
    },
    getFormData: async () => {
        const response = await GetAction('/api/CountrySetting/GetFormData');
        return {
            countries: response.countries,
            languages: response.languages
        };
    },
    columns: (t) => [
        { id: 'countryName', label: 'Country Name' },
        { id: 'dateCreated', label: 'Date Created', },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 220
        }
    ],
    validateForm: (formData) => {
        const errors = {};
        if (!formData.countryId) errors.country = 'Country is required';
        if (!formData.languageIds?.length) errors.languages = 'At least one language is required';
        if (!formData.defaultLanguageId) errors.defaultLanguage = 'Default Language is required';
        return errors;
    },
    transformSubmitData: (formData) => ({
        ...formData,
        countryId: formData.countryId,
    }),
    transformEditData: (item, auxData) => {
        const { countries, languages } = auxData;
        const country = countries.find(c => c.id === item.countryId);

        return {
            id: item.id,
            countryId: item.countryId,
            defaultLanguageId: item.defaultLanguageId,
            languageIds: item.languageIds ?? [],
            selectedLanguagesObjects: languages.filter(r => item.languageIds.includes(r.id)),
            selectedCountryObject: country,
            selectedCountry: country?.id ?? ''
        };
    },
    getPagedPayload: (filterData, pageNumber, pageSize) => {
        const payload = {
            pageNumber,
            pageSize,
            languageIds: filterData.languageIds
        };
        return payload;
    },
    formStructure: CountrySettingForm,
    filterStructure: CountrySettingFilter,
};