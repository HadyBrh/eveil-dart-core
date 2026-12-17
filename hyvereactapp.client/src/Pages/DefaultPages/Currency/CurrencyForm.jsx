import { TextField } from '@mui/material';
import { useTranslation } from "react-i18next";

const CurrencyForm = ({ formData, setFormData, errors }) => {
    const { t } = useTranslation();

    return (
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
                    label={t('SYMBOL')}
                    value={formData.symbol}
                    onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                    error={!!errors.symbol}
                    helperText={errors.symbol}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-6">
                <TextField
                    fullWidth
                    label={t('TO_USD_RATE')}
                    value={formData.toUSDRate}
                    onChange={(e) => setFormData({ ...formData, toUSDRate: e.target.value })}
                    error={!!errors.toUSDRate}
                    helperText={errors.toUSDRate}
                />
            </div>

        </div>
    );
}

export default CurrencyForm;