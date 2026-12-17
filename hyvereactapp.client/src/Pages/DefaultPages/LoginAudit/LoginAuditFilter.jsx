// Pages/LoginAudit/LoginAuditFilter.jsx
import { TextField, Button } from '@mui/material';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { useTranslation } from 'react-i18next';

const LoginAuditFilter = ({ filterData, setFilterData, onApply, onClear, onClose }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">

            <div className="col-12 mt-3">
                <TextField
                    fullWidth
                    label={t('USER')}
                    value={filterData.userName}
                    onChange={(e) =>
                        setFilterData({ ...filterData, userName: e.target.value })
                    }
                />
            </div>

            <div className="col-12 mt-3">
                <TextField
                    fullWidth
                    label={t('PLATFORM')}
                    value={filterData.platform}
                    onChange={(e) =>
                        setFilterData({ ...filterData, platform: e.target.value })
                    }
                />
            </div>

            <div className="col-12 mt-3">
                <TextField
                    fullWidth
                    label={t('RESULT')}
                    value={filterData.result}
                    onChange={(e) =>
                        setFilterData({ ...filterData, result: e.target.value })
                    }
                />
            </div>

            <div className="col-12 mt-3">
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                        format="DD/MM/YYYY"
                        label={t('FROM_DATE')}
                        value={filterData.fromDate}
                        onChange={(date) =>
                            setFilterData({ ...filterData, fromDate: date })
                        }
                        slotProps={{ textField: { fullWidth: true } }}
                    />
                </LocalizationProvider>
            </div>

            <div className="col-12 mt-3">
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                        format="DD/MM/YYYY"
                        label={t('TO_DATE')}
                        value={filterData.toDate}
                        onChange={(date) =>
                            setFilterData({ ...filterData, toDate: date })
                        }
                        slotProps={{ textField: { fullWidth: true } }}
                    />
                </LocalizationProvider>
            </div>

            <div className="col-12 mt-4 d-flex gap-2">
                <Button
                    fullWidth
                    variant="contained"
                    color="error"
                    onClick={() => {
                        onClear();
                        onClose();
                    }}
                >
                    {t('CLEAR')}
                </Button>

                <Button
                    fullWidth
                    variant="contained"
                    onClick={() => {
                        onApply();
                        onClose();
                    }}
                >
                    {t('APPLY')}
                </Button>
            </div>
        </div>
    );
};

export default LoginAuditFilter;
