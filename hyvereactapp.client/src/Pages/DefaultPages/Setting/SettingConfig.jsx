/* eslint-disable no-unreachable */
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import SettingForm from './SettingForm';
import SettingFilter from './SettingFilter';
import { getServerImageUrl } from '../../../Utilities/URLUtility';
import {
    formatPhoneNumber,
    formatPhoneNumberIntl,
    isValidPhoneNumber
} from 'react-phone-number-input';

export const SettingConfig = {
    resourceName: 'Settings',
    rowActions: { toggle: false, delete: false, restore: false }, selectable: false,
    initialForm: {
        name: '',
        email: '',
        publicUrl: '',
        phoneCountries: 'LB',
        image: '',
        imageUrl: '',
        phoneNumber: '',
        currencyId: '',
        timeZoneId: '',
        isCountryVisible: false,
        isCountryRequired: false,
        isStateVisible: false,
        isStateRequired: false,
        isCityVisible: false,
        isCityRequired: false,
        isAreaVisible: false,
        isAreaRequired: false,
        isStreetVisible: false,
        isStreetRequired: false,
        isBuildingVisible: false,
        isBuildingRequired: false,
        isFloorVisible: false,
        isFloorRequired: false,
        isDoorVisible: false,
        isDoorRequired: false,
        isFullNameVisible: false,
        isFullNameRequired: false,
        isPhoneNumberVisible: false,
        isPhoneNumberRequired: false,
        isAlternatePhoneNumberVisible: false,
        isAlternatePhoneNumberRequired: false,
        isAlternateFullNameVisible: false,
        isAlternateFullNameRequired: false,
        isPostalCodeVisible: false,
        isPostalCodeRequired: false,
        googleAddressValidation: false,
        isEmailVerificationRequired: false,
        isPhoneNumberVerificationRequired: false,
        enableEmailTwoFactor: false,
        // Two-factor login mode: 'Off' | 'Email' | 'Phone' | 'BasedOnLoginType'
        twoFactorMode: 'Off',
        passwordResetMode: 'Email',
        codeLimitPer5Min: 3,
        codeLimitPerHour: 6,
        codeLimitPerDay: 10,
        codeIpLimitPer5Min: 10,
        codeIpLimitPerHour: 30,
        codeIpLimitPerDay: 100,
        lockoutMaxFailedAttempts: 5,
        lockoutMinutes: 15,
        lockoutEscalate: true,
        maxWrongCodeAttempts: 5,
        ipMaxFailedAttempts: 20,
        ipWindowMinutes: 15,
        ipBlockMinutes: 15,
        notifyOnLockout: true,
        // Allowed login methods (at least one must stay on)
        allowEmailPasswordLogin: true,
        allowPhonePasswordLogin: false,
        allowEmailOtpLogin: false,
        allowPhoneOtpLogin: false,
        enableAuditLog: false,
        checkUpdateVersion: false,
        updateRequired: false,
        initializeFirebase: false,
        showSingupPage: false,
        showDashboardSignup: false,
        imageQuality: 70,
        androidAppLink: '',
        iOSAppLink: '',



        //###########################################################
        //###########################################################
        //###########################################################
        //###########################################################
        //####################    CUSTOM    #########################
        //###########################################################
        //###########################################################
        //###########################################################
        //###########################################################

        compnayLogoWidth: 0,
        compnayLogoHeight: 0,
        compnayBackgroundWidth: 0,
        compnayBackgroundHeight: 0,
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Setting/GetPaged',
        create: '/api/Setting/Add',
        update: '/api/Setting/Update',
        delete: '/api/Setting/Delete',
        restore: '/api/Setting/Restore',
        enableDisable: '/api/Setting/EnableDisable',
        base: '/api/Setting'
    },
    getFormData: async () => {
        const response = await GetAction('/api/Setting/GetFormData');
        return {
            Currencies: response.currencies,
            TimeZones: response.timeZones,
            TwoFactorModes: response.twoFactorModes,
            PasswordResetModes: response.passwordResetModes,
        };
    },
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
        if (!formData.email) { errors.email = t('ERR_FIELD_REQUIRED', { field: t('EMAIL') }); } else if (!/\S+@\S+\.\S+/.test(formData.email)) { errors.email = t('ERR_EMAIL_INVALID'); }
        if (!formData.phoneNumber) { errors.phoneNumber = t('ERR_FIELD_REQUIRED', { field: t('PHONE_NUMBER') }); } else if (!isValidPhoneNumber(formData.phoneNumber)) { errors.phoneNumber = errors.phoneNumber = t('ERR_PHONE_INVALID'); }
        if (!String(formData.phoneCountries || '').trim()) errors.phoneCountries = t('PC_REQUIRED', 'Choose at least one country.');
        if (!formData.currencyId) errors.currency = t('ERR_FIELD_REQUIRED', { field: t('CURRENCY') });
        if (!formData.timeZoneId) errors.timezone = t('ERR_FIELD_REQUIRED', { field: t('TIMEZONE') });
        return errors;
    },
    transformSubmitData: (formData) => {
        const formDataObj = new FormData();

        for (const key in formData) {
            const value = formData[key];

            if (value === undefined || value === null) continue;

            // Special case: format phone number
            if (key === 'phoneNumber') {
                formDataObj.append('PhoneNumber', formatPhoneNumber(value));
                formDataObj.append('PhoneNumberWithCode', formatPhoneNumberIntl(value));
                continue;
            }

            // Special case: append File
            if (key === 'File' && value instanceof File) {
                formDataObj.append('Image', value);
                continue;
            }

            // Default case: just append as-is
            formDataObj.append(key.charAt(0).toUpperCase() + key.slice(1), value);
        }

        return formDataObj;
    },
    transformEditData: (item) => {
        return {
            id: item.id,
            name: item.name,
            email: item.email,
            publicUrl: item.publicUrl || '',
            phoneCountries: item.phoneCountries || 'LB',
            phoneNumber: item.phoneNumberWithCode,
            countryCode: item.countryCode,
            phoneNumberCode: item.phoneNumberCode,
            currencyId: item.currencyId,
            timeZoneId: item.timeZoneId,
            imageUrl: getServerImageUrl(item.logo),
            isCountryVisible: item.isCountryVisible,
            isCountryRequired: item.isCountryRequired,
            isStateVisible: item.isStateVisible,
            isStateRequired: item.isStateRequired,
            isCityVisible: item.isCityVisible,
            isCityRequired: item.isCityRequired,
            isAreaVisible: item.isAreaVisible,
            isAreaRequired: item.isAreaRequired,
            isStreetVisible: item.isStreetVisible,
            isStreetRequired: item.isStreetRequired,
            isBuildingVisible: item.isBuildingVisible,
            isBuildingRequired: item.isBuildingRequired,
            isFloorVisible: item.isFloorVisible,
            isFloorRequired: item.isFloorRequired,
            isDoorVisible: item.isDoorVisible,
            isDoorRequired: item.isDoorRequired,
            isFullNameVisible: item.isFullNameVisible,
            isFullNameRequired: item.isFullNameRequired,
            isPhoneNumberVisible: item.isPhoneNumberVisible,
            isPhoneNumberRequired: item.isPhoneNumberRequired,
            isAlternatePhoneNumberVisible: item.isAlternatePhoneNumberVisible,
            isAlternatePhoneNumberRequired: item.isAlternatePhoneNumberRequired,
            isAlternateFullNameVisible: item.isAlternateFullNameVisible,
            isAlternateFullNameRequired: item.isAlternateFullNameRequired,
            isPostalCodeVisible: item.isPostalCodeVisible,
            isPostalCodeRequired: item.isPostalCodeRequired,
            googleAddressValidation: item.googleAddressValidation,
            isEmailVerificationRequired: item.isEmailVerificationRequired,
            isPhoneNumberVerificationRequired: item.isPhoneNumberVerificationRequired,
            enableEmailTwoFactor: item.enableEmailTwoFactor,
            twoFactorMode: item.twoFactorMode || 'Off',
            passwordResetMode: item.passwordResetMode || 'Email',
            codeLimitPer5Min: item.codeLimitPer5Min ?? 3,
            codeLimitPerHour: item.codeLimitPerHour ?? 6,
            codeLimitPerDay: item.codeLimitPerDay ?? 10,
            codeIpLimitPer5Min: item.codeIpLimitPer5Min ?? 10,
            codeIpLimitPerHour: item.codeIpLimitPerHour ?? 30,
            codeIpLimitPerDay: item.codeIpLimitPerDay ?? 100,
            lockoutMaxFailedAttempts: item.lockoutMaxFailedAttempts ?? 5,
            lockoutMinutes: item.lockoutMinutes ?? 15,
            lockoutEscalate: item.lockoutEscalate ?? true,
            maxWrongCodeAttempts: item.maxWrongCodeAttempts ?? 5,
            ipMaxFailedAttempts: item.ipMaxFailedAttempts ?? 20,
            ipWindowMinutes: item.ipWindowMinutes ?? 15,
            ipBlockMinutes: item.ipBlockMinutes ?? 15,
            notifyOnLockout: item.notifyOnLockout ?? true,
            allowEmailPasswordLogin: item.allowEmailPasswordLogin,
            allowPhonePasswordLogin: item.allowPhonePasswordLogin,
            allowEmailOtpLogin: item.allowEmailOtpLogin,
            allowPhoneOtpLogin: item.allowPhoneOtpLogin,
            enableAuditLog: item.enableAuditLog,
            checkUpdateVersion: item.checkUpdateVersion,
            updateRequired: item.updateRequired,
            initializeFirebase: item.initializeFirebase,
            showSingupPage: item.showSingupPage,
            showDashboardSignup: item.showDashboardSignup,
            androidAppLink: item.androidAppLink,
            iOSAppLink: item.iOSAppLink,
            imageQuality: item.imageQuality,




            //###########################################################
            //###########################################################
            //###########################################################
            //###########################################################
            //####################    CUSTOM    #########################
            //###########################################################
            //###########################################################
            //###########################################################
            //###########################################################

            compnayLogoWidth: item.compnayLogoWidth,
            compnayLogoHeight: item.compnayLogoHeight,
            compnayBackgroundWidth: item.compnayBackgroundWidth,
            compnayBackgroundHeight: item.compnayBackgroundHeight,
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
    formStructure: SettingForm,
    filterStructure: SettingFilter,
    hideAdd: true,
    hideFilter: true,
};