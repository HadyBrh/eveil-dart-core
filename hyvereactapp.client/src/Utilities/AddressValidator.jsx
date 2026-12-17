import { isValidPhoneNumber } from 'react-phone-number-input';

export function validateAddress({ address, auxData, t }) {
    const errors = {};
    const settings = auxData.settings;

    if (!address) return errors;

    if (!address.addressTitle)
        errors.addressTitle = t('ERR_FIELD_REQUIRED', { field: t('ADDRESS_TITLE') });

    if (settings?.isPhoneNumberRequired && !address.phoneNumber)
        errors.phoneNumber = t('ERR_FIELD_REQUIRED', { field: t('PHONE_NUMBER') });
    else if (address.phoneNumber && !isValidPhoneNumber(address.phoneNumber))
        errors.phoneNumber = t('ERR_PHONE_INVALID');

    if (settings?.isCountryRequired && !address.countryId)
        errors.country = t('ERR_FIELD_REQUIRED', { field: t('COUNTRY') });

    if (settings?.isStateRequired && !address.stateId)
        errors.state = t('ERR_FIELD_REQUIRED', { field: t('STATE') });

    if (settings?.isCityRequired && !address.cityId)
        errors.city = t('ERR_FIELD_REQUIRED', { field: t('CITY') });

    if (settings?.isAreaRequired && !address.areaId)
        errors.area = t('ERR_FIELD_REQUIRED', { field: t('AREA') });

    if (settings?.isStreetRequired && !address.street)
        errors.street = t('ERR_FIELD_REQUIRED', { field: t('STREET') });

    if (settings?.isBuildingRequired && !address.building)
        errors.building = t('ERR_FIELD_REQUIRED', { field: t('BUILDING') });

    if (settings?.isFloorRequired && !address.floor)
        errors.floor = t('ERR_FIELD_REQUIRED', { field: t('FLOOR') });

    if (settings?.isDoorRequired && !address.door)
        errors.door = t('ERR_FIELD_REQUIRED', { field: t('DOOR') });

    return errors;
}
