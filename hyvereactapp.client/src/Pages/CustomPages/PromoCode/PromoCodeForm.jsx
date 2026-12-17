import { InputAdornment, MenuItem, TextField } from '@mui/material';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { useTranslation } from 'react-i18next';

const PromoCodeForm = ({ formData, setFormData, errors }) => {
    const { t } = useTranslation();
    const isPercent = formData.discountType === 'Percentage';

    return (
        <LocalizationProvider dateAdapter={AdapterDayjs}>
            <div className="row mb-3">
                <div className="mt-3 col-sm-12 col-md-6">
                    <TextField fullWidth label={t('CODE')} value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                        error={!!errors.code} helperText={errors.code || t('PROMO_CODE_HELP')} />
                </div>

                {/* `select` turns a TextField into a dropdown */}
                <div className="mt-3 col-sm-12 col-md-6">
                    <TextField select fullWidth label={t('DISCOUNT_TYPE')} value={formData.discountType}
                        onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                        error={!!errors.discountType} helperText={errors.discountType}>
                        <MenuItem value="Percentage">{t('DISCOUNT_PERCENTAGE')}</MenuItem>
                        <MenuItem value="Fixed">{t('DISCOUNT_FIXED')}</MenuItem>
                    </TextField>
                </div>

                <div className="mt-3 col-sm-12 col-md-6">
                    <TextField fullWidth type="number" label={t('DISCOUNT_VALUE')} value={formData.value}
                        onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                        error={!!errors.value} helperText={errors.value}
                        slotProps={{
                            htmlInput: { min: 0, step: isPercent ? 1 : 0.01 },
                            input: isPercent
                                ? { endAdornment: <InputAdornment position="end">%</InputAdornment> }
                                : { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                        }} />
                </div>

                <div className="col-md-6 d-none d-md-block" />

                <div className="mt-3 col-sm-12 col-md-6">
                    <DatePicker format="DD/MM/YYYY" label={t('VALID_FROM')} value={formData.startsAt}
                        onChange={(date) => setFormData({ ...formData, startsAt: date })}
                        slotProps={{ textField: { fullWidth: true, error: !!errors.startsAt, helperText: errors.startsAt } }} />
                </div>

                <div className="mt-3 col-sm-12 col-md-6">
                    <DatePicker format="DD/MM/YYYY" label={t('VALID_UNTIL')} value={formData.expiresAt}
                        minDate={formData.startsAt || undefined}
                        onChange={(date) => setFormData({ ...formData, expiresAt: date })}
                        slotProps={{ textField: { fullWidth: true, error: !!errors.expiresAt, helperText: errors.expiresAt || t('PROMO_UNTIL_HELP') } }} />
                </div>
            </div>
        </LocalizationProvider>
    );
};

export default PromoCodeForm;
