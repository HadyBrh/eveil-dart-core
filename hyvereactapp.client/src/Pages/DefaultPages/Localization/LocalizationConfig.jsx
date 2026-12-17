/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import LocalizationForm from './LocalizationForm';
import LocalizationFilter from './LocalizationFilter';

export const LocalizationConfig = {
    resourceName: 'Localization',
    initialForm: {
        entityName: "",
        isMultiLanguage: false,
        entityPropertyDefinitions: []
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/EntityDefinition/GetPaged',
        create: '/api/EntityDefinition/Add',
        update: '/api/EntityDefinition/Update',
        delete: '/api/EntityDefinition/Delete',
        restore: '/api/EntityDefinition/Restore',
        enableDisable: '/api/EntityDefinition/EnableDisable',
        base: '/api/EntityDefinition'
    },
    getFormData: async () => {
        const response = await GetAction('/api/EntityDefinition/GetFormData');
        return {
            entities: response.entities,
        };
    },
    columns: (t) => [
        { id: 'entityName', label: 'Entity Name', minWidth: 400 },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData) => {
        const errors = {};
        //if (!formData.name) errors.name = 'Name is required';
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
            entityName: item.entityName,
            isMultiLanguage: item.isMultiLanguage,

            entityPropertyDefinitions: item.properties
                .filter(p => p.isMultiLanguage)
                .map(p => ({
                    propertyName: p.propertyName,
                    propertyDataType: p.dataType,
                    isMultiLanguage: p.isMultiLanguage
                }))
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
    formStructure: LocalizationForm,
    filterStructure: LocalizationFilter,
};