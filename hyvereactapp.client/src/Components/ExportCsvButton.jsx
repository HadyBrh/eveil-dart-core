import { useState } from 'react';
import { Button, CircularProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { downloadCsv } from '../Utilities/downloadCsv';
import { useSnackbar } from './SnackbarProvider';
import { Download as LuDownload } from 'lucide-react';

// Reusable button that downloads a CSV from a backend endpoint returning { fileName, csv }.
const ExportCsvButton = ({ endpoint, body = {}, label, variant = 'outlined', size = 'medium' }) => {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const [busy, setBusy] = useState(false);

    const handleClick = async () => {
        setBusy(true);
        const ok = await downloadCsv(endpoint, body);
        if (!ok) showMessage(t('EXPORT_FAILED', 'Export failed.'), 'error');
        else showMessage(t('EXPORT_READY', 'Your file is downloading.'), 'success');
        setBusy(false);
    };

    return (
        <Button
            variant={variant} color="inherit" size={size} onClick={handleClick} disabled={busy}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <LuDownload />}
        >
            {label || t('EXPORT_CSV', 'Export CSV')}
        </Button>
    );
};

export default ExportCsvButton;
