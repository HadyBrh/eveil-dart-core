/* eslint-disable no-unreachable */
import { GetAction } from '../../../Services/ApiService';
import UserAddressForm from './UserAddressForm';
import UserAddressFilter from './UserAddressFilter';
import {
    formatPhoneNumber,
    formatPhoneNumberIntl,
    isValidPhoneNumber
} from 'react-phone-number-input';

function postalFormatToRegex(format) {
    const patterns = format.split(" or ").map(f => {
        // Replace "A" with "[A-Za-z]" and "N" with "[0-9]"
        return '^' + f.replace(/A/g, '[A-Za-z]').replace(/N/g, '\\d') + '$';
    });
    return new RegExp(patterns.join('|')); // combine with OR if multiple formats
}


export const UserAddressConfig = (id) => ({
    resourceName: 'Address',
    initialForm: {
        itemId: '',
        addressTitle: '',
        fullName: '',
        phoneNumber: '',
        alternateFullName: '',
        alternatePhoneNumber: '',
        countryId: null,
        stateId: null,
        cityId: null,
        areaId: null,
        street: '',
        building: '',
        floor: '',
        door: '',
        isDefault: false,
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/ItemAddress/GetPaged',
        create: '/api/ItemAddress/Add',
        update: '/api/ItemAddress/Update',
        delete: '/api/ItemAddress/Delete',
        restore: '/api/ItemAddress/Restore',
        enableDisable: '/api/ItemAddress/EnableDisable',
        base: '/api/ItemAddress'
    },
    getFormData: async () => {
        const response = await GetAction('/api/ItemAddress/GetFormData');
        return {
            countries: response.countries,
            settings: response.settings,
        };
    },
    columns: (t) => [
        { id: 'addressTitle', label: t('ADDRESS_TITLE'), minWidth: 50 },
        { id: 'dateCreated', label: t('DATE_CREATED') },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData, auxData, t) => {
        var settings = auxData.settings;
        const errors = {};

        if (!formData.addressTitle) errors.addressTitle = t('ERR_FIELD_REQUIRED', { field: t('ADDRESS_TITLE') });
        if (settings && settings.isFullNameRequired && !formData.fullName) errors.fullName = t('ERR_FIELD_REQUIRED', { field: t('FULL_NAME') });
        if (settings && settings.isPhoneNumberRequired && !formData.phoneNumber) { errors.phoneNumber = t('ERR_FIELD_REQUIRED', { field: t('PHONE_NUMBER') }); } else if (formData.phoneNumber && !isValidPhoneNumber(formData.phoneNumber)) { errors.phoneNumber = t('ERR_PHONE_INVALID'); }
        if (settings && settings.isAlternateFullNameRequired && !formData.alternateFullName) errors.alternateFullName = t('ERR_FIELD_REQUIRED', { field: t('ALTERNATE_FULL_NAME') });
        if (settings && settings.isAlternatePhoneNumberRequired && !formData.alternatePhoneNumber) { errors.alternatePhoneNumber = t('ERR_FIELD_REQUIRED', { field: t('ALTERNATE_PHONE_NUMBER') }); } else if (formData.alternatePhoneNumber && !isValidPhoneNumber(formData.alternatePhoneNumber)) { errors.alternatePhoneNumber = t('ERR_PHONE_INVALID'); }
        if (settings && settings.isCountryRequired && !formData.countryId) errors.country = t('ERR_FIELD_REQUIRED', { field: t('COUNTRY') });
        if (settings && settings.isStateRequired && !formData.stateId) errors.state = t('ERR_FIELD_REQUIRED', { field: t('STATE') });
        if (settings && settings.isCityRequired && !formData.cityId) errors.city = t('ERR_FIELD_REQUIRED', { field: t('CITY') });
        if (settings && settings.isAreaRequired && !formData.areaId) errors.area = t('ERR_FIELD_REQUIRED', { field: t('AREA') });
        if (settings && settings.isStreetRequired && !formData.street) errors.street = t('ERR_FIELD_REQUIRED', { field: t('STREET') });
        if (settings && settings.isBuildingRequired && !formData.building) errors.building = t('ERR_FIELD_REQUIRED', { field: t('BUILDING') });
        if (settings && settings.isFloorRequired && !formData.floor) errors.floor = t('ERR_FIELD_REQUIRED', { field: t('FLOOR') });
        if (settings && settings.isDoorRequired && !formData.door) errors.door = t('ERR_FIELD_REQUIRED', { field: t('DOOR') });
        if (settings && settings.isPostalCodeRequired) {
            if (!formData.postalCode) {
                errors.postalCode = t('ERR_FIELD_REQUIRED', { field: t('POSTAL_CODE') });
            } else {
                const selectedCountry = auxData.countries?.find(c => c.id === formData.countryId);
                if (selectedCountry && selectedCountry.postalCodeFormat) {
                    const regex = postalFormatToRegex(selectedCountry.postalCodeFormat);
                    if (!regex.test(formData.postalCode)) {
                        errors.postalCode = (
                            <>
                                {t('ERR_POSTAL_CODE_FORMAT', { format: selectedCountry.postalCodeFormat })}
                                <br />
                                {t('POSTAL_CODE_FORMAT_LEGEND')}
                            </>
                        );
                    }
                }
            }
        }
        return errors;
    },
    transformSubmitData: (formData) => ({
        ...formData,
        itemId: id,
        phoneNumberCode: formData.phoneNumberCode,
        phoneNumber: formatPhoneNumber(formData.phoneNumber),
        phoneNumberWithCode: formatPhoneNumberIntl(formData.phoneNumber),
    }),
    transformEditData: (item, auxData) => {
        const selectedCountry = auxData.countries.find(c => c.id === item.countryId);

        return {
            id: item.id,
            itemId: item.itemId,
            selectedCountry: selectedCountry || null,
            addressTitle: item.addressTitle,
            fullName: item.fullName,
            phoneNumber: item.phoneNumberWithCode,
            countryCode: item.countryCode,
            phoneNumberCode: item.phoneNumberCode,
            alternateFullName: item.alternateFullName,
            alternatePhoneNumber: item.alternatePhoneNumber,
            alternateCountryCode: item.alternateCountryCode,
            alternatePhoneNumberCode: item.alternatePhoneNumberCode,
            countryId: item.countryId,
            stateId: item.stateId,
            cityId: item.cityId,
            areaId: item.areaId,
            street: item.street,
            building: item.building,
            floor: item.floor,
            door: item.door,
            isDefault: item.isDefault,
        };
    },
    getPagedPayload: (filterData, pageNumber, pageSize) => {
        const payload = {
            pageNumber,
            pageSize,
            id: id,
            search: filterData.search,
        };

        return payload;
    },
    formStructure: UserAddressForm,
    filterStructure: UserAddressFilter,
});