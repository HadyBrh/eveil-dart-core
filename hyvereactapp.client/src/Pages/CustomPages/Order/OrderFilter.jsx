import { Button, MenuItem, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ORDER_STATUSES } from '../../../Utilities/orderLabels';

const OrderFilter = ({ filterData, setFilterData, onApply, onClear, onClose }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">
            <div className="mt-3 col-12">
                <TextField fullWidth label={t('ORDER_SEARCH')} value={filterData.search}
                    onChange={(e) => setFilterData({ ...filterData, search: e.target.value })} />
            </div>
            <div className="mt-3 col-12">
                <TextField select fullWidth label={t('ORDER_STATUS')} value={filterData.status}
                    onChange={(e) => setFilterData({ ...filterData, status: e.target.value })}>
                    <MenuItem value=""><em>{t('ALL')}</em></MenuItem>
                    {Object.entries(ORDER_STATUSES).map(([value, s]) => <MenuItem key={value} value={value}>{t(s.key)}</MenuItem>)}
                </TextField>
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

export default OrderFilter;
