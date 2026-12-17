import {
    TextField, Button, FormControl, InputLabel,
    FormHelperText, Card, CardActions, CardContent,
    Typography, FormControlLabel, Switch, Slider
} from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { styled } from '@mui/material/styles';
import { isValidPhoneNumber } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import * as React from 'react';
import { useTranslation } from "react-i18next";
import { useUser } from "../../../Context/UserContext";
import PhoneField from '../../../Components/PhoneField';

const VisuallyHiddenInput = styled('input')({
    clip: 'rect(0 0 0 0)',
    clipPath: 'inset(50%)',
    height: 1,
    overflow: 'hidden',
    position: 'absolute',
    bottom: 0,
    left: 0,
    whiteSpace: 'nowrap',
    width: 1,
});

const SettingForm = ({ formData, setFormData, errors, auxData, loggedInUser }) => {
    const { t } = useTranslation();
    const { user } = useUser();
    const isSuperUser = user?.roles?.includes('SuperUser');

    const handleImageChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = () => {
                setFormData({ ...formData, imageUrl: reader.result, image: file });
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="container">
            <h3>{t('GENERAL')}</h3>
            <div className="row mb-3">
                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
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
                    <div className="row">
                        <div
                            className="col-4"
                            style={{
                                width: '50px',
                                height: '55px',
                                backgroundColor: '#eee',
                                backgroundImage: formData.imageUrl ? `url(${formData.imageUrl})` : 'none',
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                                border: '1px solid #ccc',
                            }}
                        ></div>
                        <Button
                            className="col-8"
                            style={{ 'width': '85%' }}
                            component="label"
                            role={undefined}
                            variant="contained"
                            tabIndex={-1}
                            startIcon={<CloudUploadIcon />}
                        >
                            Upload Image
                            <VisuallyHiddenInput
                                type="file"
                                accept="image/*"
                                onChange={handleImageChange}
                            />
                        </Button>
                    </div>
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

                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <FormControl fullWidth error={!!errors.currency}>
                        <Autocomplete
                            id="select-currency"
                            options={auxData.Currencies}
                            getOptionLabel={(option) => option.name}
                            value={auxData.Currencies?.find(c => c.id === formData.currencyId) || null}
                            onChange={(e, value) => { setFormData({ ...formData, currencyId: value?.id }) }}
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

                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <FormControl fullWidth error={!!errors.timezone}>
                        <Autocomplete
                            id="select-timezone"
                            options={auxData.TimeZones}
                            getOptionLabel={(option) => option.name}
                            value={auxData.TimeZones?.find(c => c.id === formData.timeZoneId) || null}
                            onChange={(e, value) => { setFormData({ ...formData, timeZoneId: value?.id }) }}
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
            </div>

            {isSuperUser && (
                <>
                    <hr />
                    <h3>{t('MOBILE_APP')}</h3>
                    <div className="row mb-3">
                        <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                            <TextField
                                fullWidth
                                label={t('ANDROID_APP_LINK')}
                                value={formData.androidAppLink}
                                onChange={(e) => setFormData({ ...formData, androidAppLink: e.target.value })}
                                error={!!errors.androidAppLink}
                                helperText={errors.androidAppLink}
                            />
                        </div>

                        <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                            <TextField
                                fullWidth
                                label={t('IOS_APP_LINK')}
                                value={formData.iOSAppLink}
                                onChange={(e) => setFormData({ ...formData, iOSAppLink: e.target.value })}
                                error={!!errors.iOSAppLink}
                                helperText={errors.iOSAppLink}
                            />
                        </div>

                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('CHECK_UPDATE_VERSION')}
                                    </Typography>
                                    <div>

                                        <FormControlLabel
                                            control={
                                                <Switch checked={!!formData.checkUpdateVersion} onChange={() => setFormData({ ...formData, checkUpdateVersion: !formData.checkUpdateVersion })} name="checkUpdateVersion" />
                                            }
                                            label={formData.checkUpdateVersion ? t('ENABLED') : t('DISABLED')} />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('UPDATE_REQUIRED')}
                                    </Typography>
                                    <div>

                                        <FormControlLabel
                                            control={
                                                <Switch checked={!!formData.updateRequired} onChange={() => setFormData({ ...formData, updateRequired: !formData.updateRequired })} name="updateRequired" />
                                            }
                                            label={formData.updateRequired ? t('ENABLED') : t('DISABLED')} />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('INITIALIZE_FIREBASE')}
                                    </Typography>
                                    <div>

                                        <FormControlLabel
                                            control={
                                                <Switch checked={!!formData.initializeFirebase} onChange={() => setFormData({ ...formData, initializeFirebase: !formData.initializeFirebase })} name="initializeFirebase" />
                                            }
                                            label={formData.initializeFirebase ? t('ENABLED') : t('DISABLED')} />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('SHOW_SIGNUP_PAGE')}
                                    </Typography>
                                    <div>

                                        <FormControlLabel
                                            control={
                                                <Switch checked={!!formData.showSingupPage} onChange={() => setFormData({ ...formData, showSingupPage: !formData.showSingupPage })} name="showSingupPage" />
                                            }
                                            label={formData.showSingupPage ? t('ENABLED') : t('DISABLED')} />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-lg-12 col-md-12 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('IMAGE_QUALITY')}
                                    </Typography>

                                    <Slider
                                        value={formData.imageQuality ?? 80}
                                        min={30}
                                        max={100}
                                        step={1}
                                        valueLabelDisplay="auto"
                                        marks={[
                                            { value: 30, label: '30' },
                                            { value: 100, label: '100' }
                                        ]}
                                        onChange={(_, value) =>
                                            setFormData({ ...formData, imageQuality: value })
                                        }
                                    />
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </>
            )}

            <hr />
            <h3>{t('DASHBOARD')}</h3>
            <div className="row mb-3">
                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('ALLOW_SIGNUP')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.showDashboardSignup} onChange={() => setFormData({ ...formData, showDashboardSignup: !formData.showDashboardSignup })} name="showDashboardSignup" />
                                    }
                                    label={formData.showDashboardSignup ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            <hr />

            <h3>{t('USER')}</h3>
            <div className="row mb-3">
                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('EMAIL_VERIFICATION_REQUIRED')}
                            </Typography>
                            <div>

                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.isEmailVerificationRequired} onChange={() => setFormData({ ...formData, isEmailVerificationRequired: !formData.isEmailVerificationRequired })} name="isEmailVerificationRequired" />
                                    }
                                    label={formData.isEmailVerificationRequired ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('PHONE_NUMBER_VERIFICATION_REQUIRED')}
                            </Typography>
                            <div>

                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.isPhoneNumberVerificationRequired} onChange={() => setFormData({ ...formData, isPhoneNumberVerificationRequired: !formData.isPhoneNumberVerificationRequired })} name="isPhoneNumberVerificationRequired" />
                                    }
                                    label={formData.isPhoneNumberVerificationRequired ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('TWO_FACTOR_LOGIN')}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    display: 'block',
                                    mb: 1
                                }}>
                                {t('TWO_FACTOR_LOGIN_DESC')}
                            </Typography>
                            <FormControl fullWidth>
                                <Autocomplete
                                    id="select-two-factor-mode"
                                    options={auxData?.TwoFactorModes || []}
                                    getOptionLabel={(option) => t(`TWO_FACTOR_${option.id}`, option.name)}
                                    value={(auxData?.TwoFactorModes || []).find((o) => o.id === formData.twoFactorMode) || null}
                                    onChange={(e, value) => setFormData({ ...formData, twoFactorMode: value?.id || 'Off' })}
                                    isOptionEqualToValue={(option, value) => option.id === value.id}
                                    renderOption={(props, option) => (<li key={option.id} {...props}>{t(`TWO_FACTOR_${option.id}`, option.name)}</li>)}
                                    renderInput={(params) => (<TextField {...params} label={t('TWO_FACTOR_LOGIN')} />)}
                                />
                            </FormControl>
                        </CardContent>
                    </Card>
                </div>

                {
                    isSuperUser &&
                    <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                        <Card sx={{ minWidth: 275 }}>
                            <CardContent>
                                <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                    {t('AUDIT_LOG')}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: 'block',
                                        mb: 1
                                    }}>
                                    {t('AUDIT_LOG_DESC')}
                                </Typography>
                                <div>
                                    <FormControlLabel
                                        control={
                                            <Switch checked={!!formData.enableAuditLog} onChange={() => setFormData({ ...formData, enableAuditLog: !formData.enableAuditLog })} name="enableAuditLog" />
                                        }
                                        label={formData.enableAuditLog ? t('ENABLED') : t('DISABLED')} />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                }
            </div>
            <hr />

            <h3>{t('LOGIN_METHODS')}</h3>
            <Typography
                variant="caption"
                sx={{
                    color: "text.secondary",
                    display: 'block',
                    mb: 1
                }}>
                {t('LOGIN_METHODS_DESC')}
            </Typography>
            <div className="row mb-3">
                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('LOGIN_EMAIL_PASSWORD')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.allowEmailPasswordLogin} onChange={() => setFormData({ ...formData, allowEmailPasswordLogin: !formData.allowEmailPasswordLogin })} name="allowEmailPasswordLogin" />
                                    }
                                    label={formData.allowEmailPasswordLogin ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('LOGIN_PHONE_PASSWORD')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.allowPhonePasswordLogin} onChange={() => setFormData({ ...formData, allowPhonePasswordLogin: !formData.allowPhonePasswordLogin })} name="allowPhonePasswordLogin" />
                                    }
                                    label={formData.allowPhonePasswordLogin ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('LOGIN_EMAIL_OTP')}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    display: 'block',
                                    mb: 1
                                }}>
                                {t('LOGIN_OTP_HINT')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.allowEmailOtpLogin} onChange={() => setFormData({ ...formData, allowEmailOtpLogin: !formData.allowEmailOtpLogin })} name="allowEmailOtpLogin" />
                                    }
                                    label={formData.allowEmailOtpLogin ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('LOGIN_PHONE_OTP')}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    display: 'block',
                                    mb: 1
                                }}>
                                {t('LOGIN_OTP_HINT')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.allowPhoneOtpLogin} onChange={() => setFormData({ ...formData, allowPhoneOtpLogin: !formData.allowPhoneOtpLogin })} name="allowPhoneOtpLogin" />
                                    }
                                    label={formData.allowPhoneOtpLogin ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
            <hr />

            <h3>{t('ADDRESS')}</h3>
            <div className="row mb-3">

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('FULL_NAME')}
                            </Typography>

                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isFullNameVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isFullNameVisible;
                                                setFormData({
                                                    ...formData,
                                                    isFullNameVisible: isVisible,
                                                    isFullNameRequired: isVisible ? formData.isFullNameRequired : false,
                                                });
                                            }}
                                            name="isFullNameVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>

                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isFullNameRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isFullNameRequired;
                                                setFormData({
                                                    ...formData,
                                                    isFullNameRequired: isRequired,
                                                    isFullNameVisible: isRequired ? true : formData.isFullNameVisible,
                                                });
                                            }}
                                            name="isFullNameRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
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
                                        <Switch
                                            checked={!!formData.isPhoneNumberVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isPhoneNumberVisible;
                                                setFormData({
                                                    ...formData,
                                                    isPhoneNumberVisible: isVisible,
                                                    isPhoneNumberRequired: isVisible ? formData.isPhoneNumberRequired : false,
                                                });
                                            }}
                                            name="isPhoneNumberVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isPhoneNumberRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isPhoneNumberRequired;
                                                setFormData({
                                                    ...formData,
                                                    isPhoneNumberRequired: isRequired,
                                                    isPhoneNumberVisible: isRequired ? true : formData.isPhoneNumberVisible,
                                                });
                                            }}
                                            name="isPhoneNumberRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('ALTERNATE_FULL_NAME')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isAlternateFullNameVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isAlternateFullNameVisible;
                                                setFormData({
                                                    ...formData,
                                                    isAlternateFullNameVisible: isVisible,
                                                    isAlternateFullNameRequired: isVisible ? formData.isAlternateFullNameRequired : false,
                                                });
                                            }}
                                            name="isAlternateFullNameVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isAlternateFullNameRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isAlternateFullNameRequired;
                                                setFormData({
                                                    ...formData,
                                                    isAlternateFullNameRequired: isRequired,
                                                    isAlternateFullNameVisible: isRequired ? true : formData.isAlternateFullNameVisible,
                                                });
                                            }}
                                            name="isAlternateFullNameRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('ALTERNATE_PHONE_NUMBER')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isAlternatePhoneNumberVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isAlternatePhoneNumberVisible;
                                                setFormData({
                                                    ...formData,
                                                    isAlternatePhoneNumberVisible: isVisible,
                                                    isAlternatePhoneNumberRequired: isVisible ? formData.isAlternatePhoneNumberRequired : false,
                                                });
                                            }}
                                            name="isAlternatePhoneNumberVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isAlternatePhoneNumberRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isAlternatePhoneNumberRequired;
                                                setFormData({
                                                    ...formData,
                                                    isAlternatePhoneNumberRequired: isRequired,
                                                    isAlternatePhoneNumberVisible: isRequired ? true : formData.isAlternatePhoneNumberVisible,
                                                });
                                            }}
                                            name="isAlternatePhoneNumberRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {
                    loggedInUser?.roles.includes('SuperUser') &&
                    <React.Fragment>
                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('COUNTRY')}
                                    </Typography>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isCountryVisible}
                                                    onChange={() => {
                                                        const isVisible = !formData.isCountryVisible;
                                                        setFormData({
                                                            ...formData,
                                                            isCountryVisible: isVisible,
                                                            isCountryRequired: isVisible ? formData.isCountryRequired : false,
                                                        });
                                                    }}
                                                    name="isCountryVisible"
                                                />
                                            }
                                            label={t('VISIBLE')}
                                        />
                                    </div>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isCountryRequired}
                                                    onChange={() => {
                                                        const isRequired = !formData.isCountryRequired;
                                                        setFormData({
                                                            ...formData,
                                                            isCountryRequired: isRequired,
                                                            isCountryVisible: isRequired ? true : formData.isCountryVisible,
                                                        });
                                                    }}
                                                    name="isCountryRequired"
                                                />
                                            }
                                            label={t('REQUIRED')}
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('STATE')}
                                    </Typography>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isStateVisible}
                                                    onChange={() => {
                                                        const isVisible = !formData.isStateVisible;
                                                        setFormData({
                                                            ...formData,
                                                            isStateVisible: isVisible,
                                                            isStateRequired: isVisible ? formData.isStateRequired : false,
                                                        });
                                                    }}
                                                    name="isStateVisible"
                                                />
                                            }
                                            label={t('VISIBLE')}
                                        />
                                    </div>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isStateRequired}
                                                    onChange={() => {
                                                        const isRequired = !formData.isStateRequired;
                                                        setFormData({
                                                            ...formData,
                                                            isStateRequired: isRequired,
                                                            isStateVisible: isRequired ? true : formData.isStateVisible,
                                                        });
                                                    }}
                                                    name="isStateRequired"
                                                />
                                            }
                                            label={t('REQUIRED')}
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('CITY')}
                                    </Typography>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isCityVisible}
                                                    onChange={() => {
                                                        const isVisible = !formData.isCityVisible;
                                                        setFormData({
                                                            ...formData,
                                                            isCityVisible: isVisible,
                                                            isCityRequired: isVisible ? formData.isCityRequired : false,
                                                        });
                                                    }}
                                                    name="isCityVisible"
                                                />
                                            }
                                            label={t('VISIBLE')}
                                        />
                                    </div>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isCityRequired}
                                                    onChange={() => {
                                                        const isRequired = !formData.isCityRequired;
                                                        setFormData({
                                                            ...formData,
                                                            isCityRequired: isRequired,
                                                            isCityVisible: isRequired ? true : formData.isCityVisible,
                                                        });
                                                    }}
                                                    name="isCityRequired"
                                                />
                                            }
                                            label={t('REQUIRED')}
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                            <Card sx={{ minWidth: 275 }}>
                                <CardContent>
                                    <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                        {t('AREA')}
                                    </Typography>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isAreaVisible}
                                                    onChange={() => {
                                                        const isVisible = !formData.isAreaVisible;
                                                        setFormData({
                                                            ...formData,
                                                            isAreaVisible: isVisible,
                                                            isAreaRequired: isVisible ? formData.isAreaRequired : false,
                                                        });
                                                    }}
                                                    name="isAreaVisible"
                                                />
                                            }
                                            label={t('VISIBLE')}
                                        />
                                    </div>
                                    <div>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={!!formData.isAreaRequired}
                                                    onChange={() => {
                                                        const isRequired = !formData.isAreaRequired;
                                                        setFormData({
                                                            ...formData,
                                                            isAreaRequired: isRequired,
                                                            isAreaVisible: isRequired ? true : formData.isAreaVisible,
                                                        });
                                                    }}
                                                    name="isAreaRequired"
                                                />
                                            }
                                            label={t('REQUIRED')}
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </React.Fragment>
                }

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('STREET')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isStreetVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isStreetVisible;
                                                setFormData({
                                                    ...formData,
                                                    isStreetVisible: isVisible,
                                                    isStreetRequired: isVisible ? formData.isStreetRequired : false,
                                                });
                                            }}
                                            name="isStreetVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isStreetRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isStreetRequired;
                                                setFormData({
                                                    ...formData,
                                                    isStreetRequired: isRequired,
                                                    isStreetVisible: isRequired ? true : formData.isStreetVisible,
                                                });
                                            }}
                                            name="isStreetRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('BUILDING')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isBuildingVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isBuildingVisible;
                                                setFormData({
                                                    ...formData,
                                                    isBuildingVisible: isVisible,
                                                    isBuildingRequired: isVisible ? formData.isBuildingRequired : false,
                                                });
                                            }}
                                            name="isBuildingVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isBuildingRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isBuildingRequired;
                                                setFormData({
                                                    ...formData,
                                                    isBuildingRequired: isRequired,
                                                    isBuildingVisible: isRequired ? true : formData.isBuildingVisible,
                                                });
                                            }}
                                            name="isBuildingRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('FLOOR')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isFloorVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isFloorVisible;
                                                setFormData({
                                                    ...formData,
                                                    isFloorVisible: isVisible,
                                                    isFloorRequired: isVisible ? formData.isFloorRequired : false,
                                                });
                                            }}
                                            name="isFloorVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isFloorRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isFloorRequired;
                                                setFormData({
                                                    ...formData,
                                                    isFloorRequired: isRequired,
                                                    isFloorVisible: isRequired ? true : formData.isFloorVisible,
                                                });
                                            }}
                                            name="isFloorRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('DOOR')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isDoorVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isDoorVisible;
                                                setFormData({
                                                    ...formData,
                                                    isDoorVisible: isVisible,
                                                    isDoorRequired: isVisible ? formData.isDoorRequired : false,
                                                });
                                            }}
                                            name="isDoorVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isDoorRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isDoorRequired;
                                                setFormData({
                                                    ...formData,
                                                    isDoorRequired: isRequired,
                                                    isDoorVisible: isRequired ? true : formData.isDoorVisible,
                                                });
                                            }}
                                            name="isDoorRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('POSTAL_CODE')}
                            </Typography>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isPostalCodeVisible}
                                            onChange={() => {
                                                const isVisible = !formData.isPostalCodeVisible;
                                                setFormData({
                                                    ...formData,
                                                    isPostalCodeVisible: isVisible,
                                                    isPostalCodeRequired: isVisible ? formData.isPostalCodeRequired : false,
                                                });
                                            }}
                                            name="isPostalCodeVisible"
                                        />
                                    }
                                    label={t('VISIBLE')}
                                />
                            </div>
                            <div>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={!!formData.isPostalCodeRequired}
                                            onChange={() => {
                                                const isRequired = !formData.isPostalCodeRequired;
                                                setFormData({
                                                    ...formData,
                                                    isPostalCodeRequired: isRequired,
                                                    isPostalCodeVisible: isRequired ? true : formData.isPostalCodeVisible,
                                                });
                                            }}
                                            name="isPostalCodeRequired"
                                        />
                                    }
                                    label={t('REQUIRED')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                    <Card sx={{ minWidth: 275 }}>
                        <CardContent>
                            <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                                {t('GOOGLE_ADDRESS_VALIDATION')}
                            </Typography>
                            <div>

                                <FormControlLabel
                                    control={
                                        <Switch checked={!!formData.googleAddressValidation} onChange={() => setFormData({ ...formData, googleAddressValidation: !formData.googleAddressValidation })} name="googleAddressValidation" />
                                    }
                                    label={formData.googleAddressValidation ? t('ENABLED') : t('DISABLED')} />
                            </div>
                        </CardContent>
                    </Card>
                </div>

            </div>

            {/*###########################################################*/}
            {/*###########################################################*/}
            {/*###########################################################*/}
            {/*###########################################################*/}
            {/*####################    CUSTOM    #########################*/}
            {/*###########################################################*/}
            {/*###########################################################*/}
            {/*###########################################################*/}
            {/*###########################################################*/}

            <h3>{t('COMPANY_STORE')}</h3>
            <div className="row mb-3">
                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <TextField
                        fullWidth
                        type="number"
                        label={t('LOGO_WIDTH')}
                        value={formData.compnayLogoWidth}
                        onChange={(e) => setFormData({ ...formData, compnayLogoWidth: e.target.value })}
                        error={!!errors.compnayLogoWidth}
                        helperText={errors.compnayLogoWidth}
                    />
                </div>

                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <TextField
                        fullWidth
                        type="number"
                        label={t('LOGO_HEIGHT')}
                        value={formData.compnayLogoHeight}
                        onChange={(e) => setFormData({ ...formData, compnayLogoHeight: e.target.value })}
                        error={!!errors.compnayLogoHeight}
                        helperText={errors.compnayLogoHeight}
                    />
                </div>

                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <TextField
                        fullWidth
                        type="number"
                        label={t('BG_WIDTH')}
                        value={formData.compnayBackgroundWidth}
                        onChange={(e) => setFormData({ ...formData, compnayBackgroundWidth: e.target.value })}
                        error={!!errors.compnayBackgroundWidth}
                        helperText={errors.compnayBackgroundWidth}
                    />
                </div>

                <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                    <TextField
                        fullWidth
                        type="number"
                        label={t('BG_HEIGHT')}
                        value={formData.compnayBackgroundHeight}
                        onChange={(e) => setFormData({ ...formData, compnayBackgroundHeight: e.target.value })}
                        error={!!errors.compnayBackgroundHeight}
                        helperText={errors.compnayBackgroundHeight}
                    />
                </div>

            </div>
        </div>
    );
};

export default SettingForm;
