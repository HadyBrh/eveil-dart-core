/* eslint-disable react-hooks/exhaustive-deps */
import { TextField } from '@mui/material';
import { useTranslation } from "react-i18next";

const LanguageForm = ({ formData, setFormData, errors }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">

            <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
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
                    label={t('LANGUAGE_CODE')}
                    value={formData.longCode}
                    onChange={(e) => setFormData({ ...formData, longCode: e.target.value })}
                    error={!!errors.longCode}
                    helperText={errors.longCode}
                />
            </div>

        </div>
    );
} 

export default LanguageForm;