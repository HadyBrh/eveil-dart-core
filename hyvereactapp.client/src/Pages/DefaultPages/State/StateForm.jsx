import { TextField, FormControl, FormHelperText } from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import { useTranslation } from "react-i18next";

const StateForm = ({ formData, setFormData, errors, auxData }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <FormControl fullWidth error={!!errors.country}>
                    <Autocomplete
                        id="select-country"
                        options={auxData.countries}
                        getOptionLabel={(option) => option.name}
                        value={auxData.countries?.find(c => c.id === formData.countryId) || null}
                        onChange={(e, value) => { setFormData({ ...formData, countryId: value?.id }) }}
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
                <TextField
                    fullWidth
                    label={t('NAME')}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    error={!!errors.name}
                    helperText={errors.name}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <TextField
                    fullWidth
                    label={t('CODE')}
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    error={!!errors.code}
                    helperText={errors.code}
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

export default StateForm;