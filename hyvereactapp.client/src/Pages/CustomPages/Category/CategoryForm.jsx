import { TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';

// The fields inside the Add / Edit dialog.
const CategoryForm = ({ formData, setFormData, errors }) => {
    const { t } = useTranslation();
    const set = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

    return (
        <div className="row mb-3">
            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('NAME')} value={formData.name} onChange={set('name')}
                    error={!!errors.name} helperText={errors.name} />
            </div>

            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('NAME_AR')} value={formData.nameAr || ''} inputProps={{ dir: 'rtl' }}
                    onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                    error={!!errors.nameAr} helperText={errors.nameAr || t('NAME_AR_HELP')} />
            </div>

            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('SLUG')} value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase() })}
                    error={!!errors.slug} helperText={errors.slug || t('SLUG_HELP')} />
            </div>

            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth type="number" label={t('SORT_ORDER')} value={formData.sortOrder} onChange={set('sortOrder')}
                    error={!!errors.sortOrder} helperText={errors.sortOrder || t('SORT_ORDER_HELP')} />
            </div>
        </div>
    );
};

export default CategoryForm;
