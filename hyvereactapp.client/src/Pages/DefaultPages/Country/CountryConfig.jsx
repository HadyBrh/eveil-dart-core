/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import CountryForm from './CountryForm';
import CountryFilter from './CountryFilter';
import { validateMultiLangField } from "../../../Utilities/MultiLangValidator";

export const CountryConfig = {
    resourceName: 'Country',
    initialForm: {
        name: '',
        code: '',
        code3: '',
        codeCurrency: '',
        codeNumeric: '',
        codePhone: '',
        latitude: '',
        longitude: '',
        zipcodeFormat: '',
        zipcodeRegex: '',
        regionId: '',
        defaultCurrencyId: '',
        timeZoneId: '',
        hasDts: false,
        dtsActive: false,
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Country/GetPaged',
        create: '/api/Country/Add',
        update: '/api/Country/Update',
        delete: '/api/Country/Delete',
        restore: '/api/Country/Restore',
        enableDisable: '/api/Country/EnableDisable',
        base: '/api/Country'
    },
    getFormData: async () => {
        const response = await GetAction('/api/Country/GetFormData');
        return {
            regions: response.regions,
            currencies: response.currencies,
            timezones: response.timezones,
            languages: response.data.languages,
            entityDefinition: response.data.entityDefinition,
        };
    },
    columns: (t) => [
        { id: 'name', label: t('NAME'), minWidth: 50 },
        { id: 'code', label: t('CODE'), minWidth: 50 },
        { id: 'codePhone', label: t('PHONE_CODE'), minWidth: 50 },
        { id: 'codeCurrency', label: t('CURRENCY_CODE'), minWidth: 50 },
        { id: 'currencyName', label: t('DEFAULT_CURRENCY'), minWidth: 50 },
        { id: 'regionName', label: t('REGION'), minWidth: 50 },
        { id: 'timeZoneName', label: t('TIMEZONE'), minWidth: 50 },
        //{ id: 'dateCreated', label: 'Date Created', minWidth: 50 },
        //{ id: 'timeZone', label: 'TimeZone', render: (row) => row.timeZone?.name || '-', minWidth: 50 },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        const hasLanguages = auxData.languages.length > 0;
        const isPropertyMulti = (propName) => auxData?.entityDefinition?.properties?.some(p => p.propertyName === propName && p.isMultiLanguage);
        validateMultiLangField({ formData, fieldName: "Name", fieldKey: "name", humanLabel: "Name", isMulti: isPropertyMulti("Name"), hasLanguages, languages: auxData.languages, errorsObject: errors, t });
        if (!formData.code) errors.code = t('ERR_FIELD_REQUIRED', { field: t('CODE') });
        if (!formData.code3) errors.code3 = t('ERR_FIELD_REQUIRED', { field: t('CODE_3') });
        if (!formData.codeCurrency) errors.codeCurrency = t('ERR_FIELD_REQUIRED', { field: t('CURRENCY_CODE') });
        if (!formData.codeNumeric) { errors.codeNumeric = t('ERR_FIELD_REQUIRED', { field: t('NUMERIC_CODE') }); } else if (isNaN(formData.codeNumeric)) { errors.codeNumeric = t('ERR_NUMERIC_CODE_VALID_NUMBER'); }
        if (!formData.codePhone) { errors.codePhone = t('ERR_FIELD_REQUIRED', { field: t('PHONE_CODE') }); } else if (isNaN(formData.codePhone)) { errors.codePhone = t('ERR_PHONE_CODE_VALID_NUMBER'); }
        if (!formData.regionId) errors.region = t('ERR_FIELD_REQUIRED', { field: t('REGION') });
        if (!formData.defaultCurrencyId) errors.currency = t('ERR_FIELD_REQUIRED', { field: t('CURRENCY') });
        if (!formData.timeZoneId) errors.timezone = t('ERR_FIELD_REQUIRED', { field: t('TIMEZONE') });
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
            code3: item.code3,
            codeCurrency: item.codeCurrency,
            codeNumeric: item.codeNumeric,
            codePhone: item.codePhone,
            latitude: item.latitude,
            longitude: item.longitude,
            zipcodeFormat: item.zipcodeFormat,
            zipcodeRegex: item.zipcodeRegex,
            regionId: item.regionId,
            defaultCurrencyId: item.defaultCurrencyId,
            timeZoneId: item.timeZoneId,
            hasDts: item.hasDts,
            dtsActive: item.dtsActive,
            translations: item.translations || {}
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
    formStructure: CountryForm,
    filterStructure: CountryFilter,
};