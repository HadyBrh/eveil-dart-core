import { TextField, FormControl, FormHelperText, InputLabel, Checkbox } from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import 'react-phone-number-input/style.css'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import CheckBoxIcon from '@mui/icons-material/CheckBox';

const icon = <CheckBoxOutlineBlankIcon fontSize="small" />;
const checkedIcon = <CheckBoxIcon fontSize="small" />;

const CountrySettingForm = ({ formData, setFormData, errors, auxData }) => (
    <div className="row mb-3">

        <div className="mt-3 col-12">
            <FormControl fullWidth error={!!errors.languages}>
                <Autocomplete
                    multiple
                    id="checkboxes-tags-languages"
                    options={auxData.languages || []}
                    disableCloseOnSelect
                    getOptionLabel={(option) => option.name}
                    value={formData?.selectedLanguagesObjects || []}
                    onChange={(e, newValue) => {
                        setFormData({
                            ...formData,
                            selectedLanguagesObjects: newValue,
                            languageIds: newValue.map(r => r.id)
                        });
                    }}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    renderOption={(props, option, { selected }) => (
                        <li {...props}>
                            <Checkbox
                                icon={icon}
                                checkedIcon={checkedIcon}
                                style={{ marginRight: 8 }}
                                checked={selected}
                            />
                            {option.name}
                        </li>
                    )}
                    renderInput={(params) => (
                        <TextField {...params} error={!!errors.languages} label="Languages" placeholder="Search languages" />
                    )}
                />
                {errors.languages && (
                    <FormHelperText>{errors.languages}</FormHelperText>
                )}
            </FormControl>
        </div>

        <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
            <FormControl fullWidth error={!!errors.country}>
                <Autocomplete
                    id="select-country"
                    options={auxData.countries}
                    getOptionLabel={(option) => option.name}
                    value={auxData.countries?.find(c => c.id === formData.countryId) || null}
                    onChange={(e, value) => setFormData({ ...formData, countryId: value?.id })}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    renderOption={(props, option) => (
                        <li key={option.id} {...props}>{option.name}</li>
                    )}
                    renderInput={(params) => (
                        <TextField {...params} label="Country" error={!!errors.country} />
                    )}
                />
                {errors.country && (
                    <FormHelperText>{errors.country}</FormHelperText>
                )}
            </FormControl>
        </div>

        <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
            <FormControl fullWidth error={!!errors.defaultLanguage}>
                <Autocomplete
                    id="select-defaultLanguage"
                    options={formData.selectedLanguagesObjects || []}
                    getOptionLabel={(option) => option.name}
                    value={
                        (formData.selectedLanguagesObjects || []).find(
                            c => c.id === formData.defaultLanguageId
                        ) || null
                    }
                    onChange={(e, value) =>
                        setFormData({
                            ...formData,
                            defaultLanguageId: value?.id
                        })
                    }
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    renderOption={(props, option) => (
                        <li key={option.id} {...props}>{option.name}</li>
                    )}
                    renderInput={(params) => (
                        <TextField {...params} label="Default Language" error={!!errors.defaultLanguage} />
                    )}
                />
                {errors.defaultLanguage && (
                    <FormHelperText>{errors.defaultLanguage}</FormHelperText>
                )}
            </FormControl>
        </div>
    </div>
);

export default CountrySettingForm;