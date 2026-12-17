import { TextField } from '@mui/material';
import { useTranslation } from "react-i18next";

const RegionForm = ({ formData, setFormData, errors }) => {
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

        </div>
    );
}

export default RegionForm;