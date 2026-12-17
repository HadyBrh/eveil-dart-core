/* eslint-disable react-hooks/exhaustive-deps */
import {
    TextField,
    FormControl,
    FormHelperText,
    InputLabel,
} from '@mui/material';
import Autocomplete from './ui/Autocomplete';
import { useEffect } from 'react';
import { PostAction } from '../Services/ApiService';
import { useSnackbar } from './SnackbarProvider';
import { isValidPhoneNumber } from 'react-phone-number-input';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import 'react-phone-number-input/style.css';
import { useTranslation } from "react-i18next";
import PhoneField from './PhoneField';

const AddressForm = ({
    formData,
    setFormData,
    errors,
    auxData,
    apiPrefix = '/api/ItemAddress'
}) => {
    const { showMessage } = useSnackbar();
    const { t } = useTranslation();

    const OnCountryChanged = async (item) => {
        setFormData({ ...formData, countryId: item?.id, selectedCountry: item, stateId: null, states: [], selectedState: null, cities: [], selectedCity: null, cityId: null, areas: [], selectedArea: null, areaId: null });
        if (item) {
            const result = await PostAction("/api/ItemAddress/GetStates", { id: item.id });
            if (!result.success) {
                showMessage(result.error, 'error');
                return;
            }
            setFormData({ ...formData, countryId: item?.id, selectedCountry: item, stateId: null, states: result.data, selectedState: null, cities: [], selectedCity: null, cityId: null, areas: [], selectedArea: null, areaId: null });
        }
    };

    const OnStateChanged = async (item) => {
        setFormData({ ...formData, stateId: item?.id, selectedState: item, cityId: null, selectedCity: null, cities: [], areaId: null, selectedArea: null, areas: [] });
        if (item) {
            const result = await PostAction("/api/ItemAddress/GetCities", { id: item.id });
            if (!result.success) {
                showMessage(result.error, 'error');
                return;
            }
            setFormData({ ...formData, stateId: item?.id, selectedState: item, cityId: null, cities: result.data, selectedCity: null, areaId: null, selectedArea: null, areas: [] });
        }
    };

    const OnCityChanged = async (item) => {
        setFormData({ ...formData, cityId: item?.id, selectedCity: item, areaId: null, selectedArea: null, areas: [] });
        if (item) {
            const result = await PostAction("/api/ItemAddress/GetAreas", { id: item.id });
            if (!result.success) {
                showMessage(result.error, 'error');
                return;
            }
            setFormData({ ...formData, cityId: item?.id, selectedCity: item, areas: result.data, selectedArea: null, areaId: null });
        }
    };

    useEffect(() => {
        const loadInitialStates = async () => {
            if (formData.id && formData.selectedCountry?.id) {
                const result = await PostAction("/api/ItemAddress/GetStates", {
                    id: formData.selectedCountry.id
                });
                if (result.success) {
                    var states = result.data;
                    var selectedState = result.data.find(c => c.id === formData.stateId);
                    const result2 = await PostAction("/api/ItemAddress/GetCities", {
                        id: formData.stateId
                    });
                    if (result2.success) {
                        var cities = result2.data;
                        var selectedCity = result2.data.find(c => c.id === formData.cityId);
                        const result3 = await PostAction("/api/ItemAddress/GetAreas", {
                            id: formData.cityId
                        });
                        if (result3.success) {
                            var areas = result3.data;
                            var selectedArea = result3.data.find(c => c.id === formData.areaId);
                            setFormData({ ...formData, countryId: formData?.countryId, selectedCountry: formData.selectedCountry, states: states, selectedState: selectedState, cities: cities, selectedCity: selectedCity, areas: areas, selectedArea: selectedArea });
                        }
                    }
                }
            }
        };
        loadInitialStates();
    }, [formData.id]);

    return (
        <div className="row mb-3">

            <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
                <TextField
                    fullWidth
                    label={t('ADDRESS_TITLE')}
                    value={formData.addressTitle}
                    onChange={(e) => setFormData({ ...formData, addressTitle: e.target.value })}
                    error={!!errors.addressTitle}
                    helperText={errors.addressTitle}
                />
            </div>

            {auxData && auxData.settings && auxData.settings.isFullNameVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <TextField
                        fullWidth
                        label={t('FULL_NAME')}
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        error={!!errors.fullName}
                        helperText={errors.fullName}
                    />
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isPhoneNumberVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <FormControl fullWidth error={!!errors.phoneNumber}>
                        <InputLabel shrink htmlFor="phone-input-lbl">
                            {t('PHONE_NUMBER')}
                        </InputLabel>
                        <PhoneField
                            id="phone-input"
                            value={formData.phoneNumber}
                            onChange={(value) => {
                                if (value) {
                                    const phoneNumberObj = parsePhoneNumberFromString(value);
                                    if (phoneNumberObj) {
                                        setFormData({ ...formData, phoneNumber: value, countryCode: phoneNumberObj.country, phoneNumberCode: phoneNumberObj.countryCallingCode });
                                    }
                                }
                                if (value && !isValidPhoneNumber(value)) {
                                    errors.phoneNumber = t('ERR_PHONE_INVALID');
                                } else {
                                    errors.phoneNumber = '';
                                }
                            }}
                            className="mui-phone-input"
                        />
                        <FormHelperText>{errors.phoneNumber}</FormHelperText>
                    </FormControl>
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isAlternateFullNameVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <TextField
                        fullWidth
                        label={t('ALTERNATE_FULL_NAME')}
                        value={formData.alternateFullName}
                        onChange={(e) => setFormData({ ...formData, alternateFullName: e.target.value })}
                        error={!!errors.alternateFullName}
                        helperText={errors.alternateFullName}
                    />
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isAlternatePhoneNumberVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <FormControl fullWidth error={!!errors.alternatePhoneNumber}>
                        <InputLabel shrink htmlFor="phone-input-lbl">
                            {t('ALTERNATE_PHONE_NUMBER')}
                        </InputLabel>
                        <PhoneField
                            id="phone-input"
                            value={formData.alternatePhoneNumber}
                            onChange={(value) => {
                                if (value) {
                                    const alternatePhoneNumberObj = parsePhoneNumberFromString(value);
                                    if (alternatePhoneNumberObj) {
                                        setFormData({ ...formData, alternatePhoneNumber: value, countryCode: alternatePhoneNumberObj.country, alternatePhoneNumberCode: alternatePhoneNumberObj.countryCallingCode });
                                    }
                                }
                                if (value && !isValidPhoneNumber(value)) {
                                    errors.alternatePhoneNumber = t('ERR_PHONE_INVALID');
                                } else {
                                    errors.alternatePhoneNumber = '';
                                }
                            }}
                            className="mui-phone-input"
                        />
                        <FormHelperText>{errors.alternatePhoneNumber}</FormHelperText>
                    </FormControl>
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isCountryVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <FormControl fullWidth error={!!errors.country}>
                        <Autocomplete
                            id="select-country"
                            options={auxData.countries}
                            getOptionLabel={(option) => option.name}
                            value={auxData.countries?.find(c => c.id === formData.countryId) || null}
                            onChange={(e, value) => { OnCountryChanged(value); }}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            renderOption={(props, option) => (
                                <li key={option.id} {...props}>{option.name}</li>
                            )}
                            renderInput={(params) => (
                                <TextField {...params} label={t('COUNTRY')} error={!!errors.country} />
                            )}
                        />
                        {errors.country && (
                            <FormHelperText>{errors.country}</FormHelperText>
                        )}
                    </FormControl>
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isStateVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <FormControl fullWidth error={!!errors.state}>
                        <Autocomplete
                            id="select-state"
                            options={formData?.states || []}
                            getOptionLabel={(option) => option.name}
                            value={formData?.states?.find(c => c.id === formData.stateId) || null}
                            onChange={(e, value) => { OnStateChanged(value) }}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            disabled={!formData.selectedCountry}
                            renderOption={(props, option) => (
                                <li key={option.id} {...props}>{option.name}</li>
                            )}
                            renderInput={(params) => (
                                <TextField {...params} label={t('STATE')} error={!!errors.state} />
                            )}
                        />
                        {errors.state && (
                            <FormHelperText>{errors.state}</FormHelperText>
                        )}
                    </FormControl>
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isCityVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <FormControl fullWidth error={!!errors.city}>
                        <Autocomplete
                            id="select-city"
                            options={formData?.cities || []}
                            getOptionLabel={(option) => option.name}
                            value={formData?.cities?.find(c => c.id === formData.cityId) || null}
                            onChange={(e, value) => { OnCityChanged(value) }}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            disabled={!formData.selectedState}
                            renderOption={(props, option) => (
                                <li key={option.id} {...props}>{option.name}</li>
                            )}
                            renderInput={(params) => (
                                <TextField {...params} label={t('CITY')} error={!!errors.city} />
                            )}
                        />
                        {errors.city && (
                            <FormHelperText>{errors.city}</FormHelperText>
                        )}
                    </FormControl>
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isAreaVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <FormControl fullWidth error={!!errors.area}>
                        <Autocomplete
                            id="select-area"
                            options={formData?.areas || []}
                            getOptionLabel={(option) => option.name}
                            value={formData?.areas?.find(c => c.id === formData.areaId) || null}
                            onChange={(e, value) => setFormData({ ...formData, areaId: value?.id })}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            disabled={!formData.selectedCity}
                            renderOption={(props, option) => (
                                <li key={option.id} {...props}>{option.name}</li>
                            )}
                            renderInput={(params) => (
                                <TextField {...params} label={t('AREA')} error={!!errors.area} />
                            )}
                        />
                        {errors.city && (
                            <FormHelperText>{errors.area}</FormHelperText>
                        )}
                    </FormControl>
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isStreetVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <TextField
                        fullWidth
                        label={t('STREET')}
                        value={formData.street}
                        onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                        error={!!errors.street}
                        helperText={errors.street}
                    />
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isBuildingVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <TextField
                        fullWidth
                        label={t('BUILDING')}
                        value={formData.building}
                        onChange={(e) => setFormData({ ...formData, building: e.target.value })}
                        error={!!errors.building}
                        helperText={errors.building}
                    />
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isFloorVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <TextField
                        fullWidth
                        label={t('FLOOR')}
                        value={formData.floor}
                        onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                        error={!!errors.floor}
                        helperText={errors.floor}
                    />
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isDoorVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <TextField
                        fullWidth
                        label={t('DOOR')}
                        value={formData.door}
                        onChange={(e) => setFormData({ ...formData, door: e.target.value })}
                        error={!!errors.door}
                        helperText={errors.door}
                    />
                </div>
            }

            {auxData && auxData.settings && auxData.settings.isPostalCodeVisible &&
                <div className="mt-3 col-sm-12 col-md-6 col-lg-3">
                    <TextField
                        fullWidth
                        label={t('POSTAL_CODE')}
                        value={formData.postalCode}
                        onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                        error={!!errors.postalCode}
                        helperText={errors.postalCode}
                    />
                </div>
            }

        </div>
    );
};

export default AddressForm;
