import { TextField, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';

// The side panel that opens when you click "Filter".
const CategoryFilter = ({ filterData, setFilterData, onApply, onClear, onClose }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">
            <div className="mt-3 col-12">
                <TextField fullWidth label={t('NAME')} value={filterData.search}
                    onChange={(e) => setFilterData({ ...filterData, search: e.target.value })} />
            </div>

            <div className="mt-4 col-12 d-flex justify-content-end gap-2">
                <Button variant="contained" fullWidth color="error" onClick={() => { onClear(); onClose(); }}>
                    {t('CLEAR')}
                </Button>
                <Button variant="contained" fullWidth onClick={() => { onApply(); onClose(); }}>
                    {t('APPLY')}
                </Button>
            </div>
        </div>
    );
};

export default CategoryFilter;
