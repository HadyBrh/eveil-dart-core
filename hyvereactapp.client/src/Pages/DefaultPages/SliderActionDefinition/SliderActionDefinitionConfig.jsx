/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import SliderActionDefinitionForm from './SliderActionDefinitionForm';
import SliderActionDefinitionFilter from './SliderActionDefinitionFilter';

export const SliderActionDefinitionConfig = {
    resourceName: 'SliderActionDefinition',
    initialForm: {
        name: "",
        targetEntity: "",
        requiresEntity: false,
        requiresUrl: false,
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/SliderActionDefinition/GetPaged',
        create: '/api/SliderActionDefinition/Add',
        update: '/api/SliderActionDefinition/Update',
        delete: '/api/SliderActionDefinition/Delete',
        restore: '/api/SliderActionDefinition/Restore',
        enableDisable: '/api/SliderActionDefinition/EnableDisable',
        base: '/api/SliderActionDefinition'
    },
    getFormData: async () => {
        const response = await GetAction('/api/SliderActionDefinition/GetFormData');
        return {
            entities: response.entities,
        };
    },
    columns: (t) => [
        { id: 'name', label: 'Name', minWidth: 400 },
        { id: 'targetEntity', label: 'Target Entity', minWidth: 400 },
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
            name: item.name,
            targetEntity: item.targetEntity,
            requiresEntity: item.requiresEntity,
            requiresUrl: item.requiresUrl,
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
    formStructure: SliderActionDefinitionForm,
    filterStructure: SliderActionDefinitionFilter,
};