import { TextField, FormControl, FormHelperText, FormControlLabel, Switch } from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import { useTranslation } from "react-i18next";
import MultiLangEntityGenerator from '../../../Components/MultiLangEntityGenerator';

const CountryForm = ({ formData, setFormData, errors, auxData }) => {
    const { t } = useTranslation();

    const isMulti = (propName) => {
        const propIsMulti = auxData?.entityDefinition?.properties?.some(p => p.propertyName === propName && p.isMultiLanguage);
        return propIsMulti;
    };

    return (
        <div className="row mb-3">

            {!isMulti("Name") && (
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
            )}

            <MultiLangEntityGenerator
                entityDefinition={auxData.entityDefinition}
                languages={auxData.languages}
                values={formData.translations}
                errors={errors}
                onChange={(propertyName, langId, text) => {
                    setFormData({
                        ...formData,
                        translations: {
                            ...formData.translations,
                            [propertyName]: {
                                ...(formData.translations?.[propertyName] || {}),
                                [langId]: text
                            }
                        }
                    });
                }}
            />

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

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <TextField
                    fullWidth
                    label={t('CODE_3')}
                    value={formData.code3}
                    onChange={(e) => setFormData({ ...formData, code3: e.target.value })}
                    error={!!errors.code3}
                    helperText={errors.code3}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <TextField
                    fullWidth
                    label={t('CURRENCY_CODE')}
                    value={formData.codeCurrency}
                    onChange={(e) => setFormData({ ...formData, codeCurrency: e.target.value })}
                    error={!!errors.codeCurrency}
                    helperText={errors.codeCurrency}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <TextField
                    fullWidth
                    label={t('NUMERIC_CODE')}
                    value={formData.codeNumeric}
                    onChange={(e) => setFormData({ ...formData, codeNumeric: e.target.value })}
                    error={!!errors.codeNumeric}
                    helperText={errors.codeNumeric}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <TextField
                    fullWidth
                    label={t('PHONE_CODE')}
                    value={formData.codePhone}
                    onChange={(e) => setFormData({ ...formData, codePhone: e.target.value })}
                    error={!!errors.codePhone}
                    helperText={errors.codePhone}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <FormControl fullWidth error={!!errors.region}>
                    <Autocomplete
                        id="select-region"
                        options={auxData.regions}
                        getOptionLabel={(option) => option.name}
                        value={auxData.regions?.find(c => c.id === formData.regionId) || null}
                        onChange={(e, value) => setFormData({ ...formData, regionId: value?.id })}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderOption={(props, option) => (
                            <li key={option.id} {...props}>{option.name}</li>
                        )}
                        renderInput={(params) => (
                            <TextField {...params} label={t('REGION')} error={!!errors.region} />
                        )}
                    />
                    {errors.region && (
                        <FormHelperText>{errors.region}</FormHelperText>
                    )}
                </FormControl>
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <FormControl fullWidth error={!!errors.region}>
                    <Autocomplete
                        id="select-currency"
                        options={auxData.currencies}
                        getOptionLabel={(option) => option.name}
                        value={auxData.currencies?.find(c => c.id === formData.defaultCurrencyId) || null}
                        onChange={(e, value) => setFormData({ ...formData, defaultCurrencyId: value?.id })}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderOption={(props, option) => (
                            <li key={option.id} {...props}>{option.name}</li>
                        )}
                        renderInput={(params) => (
                            <TextField {...params} label={t('CURRENCY')} error={!!errors.currency} />
                        )}
                    />
                    {errors.currency && (
                        <FormHelperText>{errors.currency}</FormHelperText>
                    )}
                </FormControl>
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <FormControl fullWidth error={!!errors.timezone}>
                    <Autocomplete
                        id="select-timezone"
                        options={auxData.timezones}
                        getOptionLabel={(option) => option.name}
                        value={auxData.timezones?.find(c => c.id === formData.timeZoneId) || null}
                        onChange={(e, value) => setFormData({ ...formData, timeZoneId: value?.id })}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderOption={(props, option) => (
                            <li key={option.id} {...props}>{option.name}</li>
                        )}
                        renderInput={(params) => (
                            <TextField {...params} label={t('TIMEZONE')} error={!!errors.timezone} />
                        )}
                    />
                    {errors.timezone && (
                        <FormHelperText>{errors.timezone}</FormHelperText>
                    )}
                </FormControl>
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

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('ZIPCODE_FORMAT')}
                    value={formData.zipcodeFormat}
                    onChange={(e) => setFormData({ ...formData, zipcodeFormat: e.target.value })}
                    error={!!errors.zipcodeFormat}
                    helperText={errors.zipcodeFormat}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('ZIPCODE_REGEX')}
                    value={formData.zipcodeRegex}
                    onChange={(e) => setFormData({ ...formData, zipcodeRegex: e.target.value })}
                    error={!!errors.zipcodeRegex}
                    helperText={errors.zipcodeRegex}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <FormControlLabel
                    control={
                        <Switch checked={formData.hasDts} onChange={() => setFormData({ ...formData, hasDts: !formData.hasDts })} name="hasDts" />
                    }
                    label={t('HAS_DTS')}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <FormControlLabel
                    control={
                        <Switch checked={formData.dtsActive} onChange={() => setFormData({ ...formData, dtsActive: !formData.dtsActive })} name="dtsActive" />
                    }
                    label={t('DTS_ACTIVE')}
                />
            </div>

        </div>
    );
} 

export default CountryForm;