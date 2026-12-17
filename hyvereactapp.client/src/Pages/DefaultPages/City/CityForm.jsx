/* eslint-disable react-hooks/exhaustive-deps */
import { TextField, FormControl, FormHelperText } from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import { useEffect } from 'react';
import { useTranslation } from "react-i18next";
import { PostAction } from '../../../Services/ApiService';
import { useSnackbar } from '../../../Components/SnackbarProvider';

const CityForm = ({ formData, setFormData, errors, auxData }) => {
    const { showMessage } = useSnackbar();
    const { t } = useTranslation();

    const OnCountryChanged = async (item) => {
        setFormData({ ...formData, countryId: item?.id, selectedCountry: item, stateId: null, states: [], selectedState: null });
        if (item) {
            const result = await PostAction("/api/City/GetStates", { id: item.id });
            if (!result.success) {
                showMessage(result.error, 'error');
                return;
            }
            setFormData({ ...formData, countryId: item?.id, selectedCountry: item, stateId: null, states: result.data, selectedState: null });
        }
    };

    useEffect(() => {
        const loadInitialStates = async () => {
            if (formData.id && formData.selectedCountry?.id) {
                const result = await PostAction("/api/City/GetStates", {
                    id: formData.selectedCountry.id
                });
                if (result.success) {
                    setFormData(prev => ({
                        ...prev,
                        states: result.data,
                        selectedState: result.data.find(s => s.id === prev.stateId) || null
                    }));
                    setFormData({ ...formData, countryId: formData?.countryId, selectedCountry: formData.selectedCountry, stateId: formData?.stateId, states: result.data, selectedState: result.data.find(c => c.id === formData.stateId) });
                }
            }
        };
        loadInitialStates();
    }, [formData.id]);

    return (
        <div className="row mb-3">

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <FormControl fullWidth error={!!errors.country}>
                    <Autocomplete
                        id="select-country"
                        options={auxData.countries}
                        getOptionLabel={(option) => option.name}
                        value={auxData.countries?.find(c => c.id === formData.countryId) || null}
                        onChange={(e, value) => {OnCountryChanged(value); }}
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

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <FormControl fullWidth error={!!errors.state}>
                    <Autocomplete
                        id="select-state"
                        options={formData?.states || []}
                        getOptionLabel={(option) => option.name}
                        value={formData?.states?.find(c => c.id === formData.stateId) || null}
                        onChange={(e, value) => setFormData({ ...formData, stateId: value?.id })}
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

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <TextField
                    fullWidth
                    label={t('NAME')}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    error={!!errors.name}
                    helperText={errors.name}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('LATITUDE')}
                    value={formData.latitude}
                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                    error={!!errors.latitude}
                    helperText={errors.latitude}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('LONGITUDE')}
                    value={formData.longitude}
                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                    error={!!errors.longitude}
                    helperText={errors.longitude}
                />
            </div>

        </div>
    );
}

export default CityForm;