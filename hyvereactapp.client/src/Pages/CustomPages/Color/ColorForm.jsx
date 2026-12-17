import { TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';

// The browser's color picker only understands full "#RRGGBB" codes.
const toPickerValue = (hex) => (/^#[0-9A-Fa-f]{6}$/.test(hex || '') ? hex : '#000000');

const ColorForm = ({ formData, setFormData, errors }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">
            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('NAME')} value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    error={!!errors.name} helperText={errors.name} />
            </div>

            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('NAME_AR')} value={formData.nameAr || ''} inputProps={{ dir: 'rtl' }}
                    onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                    error={!!errors.nameAr} helperText={errors.nameAr || t('NAME_AR_HELP')} />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 d-flex gap-2 align-items-start">
                {/* Clicking the square opens the system color picker; it fills the text box below */}
                <input
                    type="color"
                    aria-label={t('COLOR')}
                    value={toPickerValue(formData.hex)}
                    onChange={(e) => setFormData({ ...formData, hex: e.target.value.toUpperCase() })}
                    style={{ width: 56, height: 56, padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
                />
                <TextField fullWidth label={t('HEX_CODE')} value={formData.hex}
                    onChange={(e) => setFormData({ ...formData, hex: e.target.value })}
                    error={!!errors.hex} helperText={errors.hex || '#5C3D2E'} />
            </div>
        </div>
    );
};

export default ColorForm;
