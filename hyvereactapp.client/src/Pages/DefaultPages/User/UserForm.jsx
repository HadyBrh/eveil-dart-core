import dayjs from 'dayjs';
import 'dayjs/locale/en';
import { TextField, FormControl, FormHelperText, InputLabel, Checkbox, Card, CardContent, Typography, FormControlLabel, Switch } from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { isValidPhoneNumber } from 'react-phone-number-input';
import 'react-phone-number-input/style.css'
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import { useTranslation } from "react-i18next";
import PhoneField from '../../../Components/PhoneField';

const icon = <CheckBoxOutlineBlankIcon fontSize="small" />;
const checkedIcon = <CheckBoxIcon fontSize="small" />;

const UserForm = ({ formData, setFormData, errors, auxData }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">
            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('FIRST_NAME')}
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    error={!!errors.firstName}
                    helperText={errors.firstName}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('LAST_NAME')}
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    error={!!errors.lastName}
                    helperText={errors.lastName}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('EMAIL')}
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    error={!!errors.email}
                    helperText={errors.email}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                        format="DD/MM/YYYY"
                        label={t('DATE_OF_BIRTH')}
                        value={formData.dateOfBirth}
                        onChange={(date) => setFormData({ ...formData, dateOfBirth: date })}
                        disableFuture
                        maxDate={dayjs().subtract(18, 'year')}
                        slotProps={{
                            textField: {
                                error: !!errors.dateOfBirth,
                                helperText: errors.dateOfBirth,
                                fullWidth: true,
                            },
                        }}
                    />
                </LocalizationProvider>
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
                            <TextField {...params} label={t('COUNTRY')} error={!!errors.country} />
                        )}
                    />
                    {errors.country && (
                        <FormHelperText>{errors.country}</FormHelperText>
                    )}
                </FormControl>
            </div>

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
                                    //console.log('Country ISO:', phoneNumberObj.country); // 'LB'
                                    //console.log('Country Calling Code:', phoneNumberObj.countryCallingCode); // '961'
                                    //console.log('National number:', phoneNumberObj.nationalNumber); // '70123456'
                                    //console.log('Formatted:', phoneNumberObj.formatInternational()); // '+961 70 123 456'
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

            {!formData.id && (
                <>
                    <div className="mt-3 col-12">
                        <TextField
                            fullWidth
                            label={t('PASSWORD')}
                            type="password"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            error={!!errors.password}
                            helperText={errors.password}
                        />
                    </div>

                    <div className="mt-3 col-12">
                        <TextField
                            fullWidth
                            label={t('CONFIRM_PASSWORD')}
                            type="password"
                            value={formData.confirmPassword}
                            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                            error={!!errors.confirmPassword}
                            helperText={errors.confirmPassword}
                        />
                    </div>
                </>
            )}

            <div className="mt-3 col-12">
                <FormControl fullWidth error={!!errors.roles}>
                    <Autocomplete
                        multiple
                        id="checkboxes-tags-roles"
                        options={auxData.roles || []}
                        disableCloseOnSelect
                        getOptionLabel={(option) => option.name}
                        value={formData?.selectedRolesObjects || []}
                        onChange={(e, newValue) => {
                            setFormData({
                                ...formData,
                                selectedRolesObjects: newValue,
                                roles: newValue.map(r => r.name)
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
                            <TextField {...params} error={!!errors.roles} label={t('ROLES')} placeholder={t('SEARCH_ROLES')} />
                        )}
                    />
                    {errors.roles && (
                        <FormHelperText>{errors.roles}</FormHelperText>
                    )}
                </FormControl>
            </div>

            {!!formData.id && (
                <>
                    <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                        <Card sx={{ minWidth: 275 }}>
                            <CardContent>
                                <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                    {t('EMAIL')}
                                </Typography>
                                <div>

                                    <FormControlLabel
                                        control={
                                            <Switch checked={formData.emailConfirmed} onChange={() => setFormData({ ...formData, emailConfirmed: !formData.emailConfirmed })} name="emailConfirmed" />
                                        }
                                        label={formData.emailConfirmed ? t('VERIFIED') : t('NOT_VERIFIED')} />
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                        <Card sx={{ minWidth: 275 }}>
                            <CardContent>
                                <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                    {t('PHONE_NUMBER')}
                                </Typography>
                                <div>

                                    <FormControlLabel
                                        control={
                                            <Switch checked={formData.phoneNumberConfirmed} onChange={() => setFormData({ ...formData, phoneNumberConfirmed: !formData.phoneNumberConfirmed })} name="phoneNumberConfirmed" />
                                        }
                                        label={formData.phoneNumberConfirmed ? t('VERIFIED') : t('NOT_VERIFIED')} />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </>
            )}

        </div>
    );
}

export default UserForm;