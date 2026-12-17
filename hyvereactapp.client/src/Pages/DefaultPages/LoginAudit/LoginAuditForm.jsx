// Pages/LoginAudit/LoginAuditForm.jsx
import {
    Grid,
    Card,
    CardContent,
    Typography,
    Divider,
    Chip
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { formatDateTime } from '../../../Components/ui/cells';

const LoginAuditForm = ({ formData }) => {
    const { t } = useTranslation();

    const getResultIcon = (result) => {
        switch (result) {
            case 'Success':
                return <CheckCircleIcon />;
            case 'VerificationRequired':
                return <WarningAmberIcon />;
            case 'Failed':
                return <ErrorIcon />;
            default:
                return null;
        }
    };

    const getResultColor = (result) => {
        switch (result) {
            case 'Success':
                return 'success';
            case 'VerificationRequired':
                return 'warning';
            case 'Failed':
                return 'error';
            default:
                return 'default';
        }
    };


    return (
        <Grid container spacing={2}>

            {/* ===== SUMMARY ===== */}
            <Grid size={12}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="subtitle2">
                            {t('LOGIN_AUDIT_SUMMARY')}
                        </Typography>
                        <Divider sx={{ mb: 2 }} />

                        <Typography><strong>{t('USER')}:</strong> {formData.userName}</Typography>

                        <Typography>
                            <strong>{t('RESULT')}:</strong>{' '}
                            <Chip
                                size="small"
                                icon={getResultIcon(formData.result)}
                                label={formData.result}
                                color={getResultColor(formData.result)}
                                variant="outlined"
                            />
                        </Typography>

                        <Typography><strong>{t('PLATFORM')}:</strong> {formData.platform}</Typography>
                        <Typography><strong>{t('DEVICE_TYPE')}:</strong> {formData.deviceType}</Typography>
                        <Typography><strong>{t('OS')}:</strong> {formData.os}</Typography>
                        <Typography><strong>{t('BROWSER')}:</strong> {formData.browser}</Typography>
                        <Typography><strong>IP Address:</strong> {formData.ipAddress}</Typography>
                        <Typography><strong>{t('DATE')}:</strong> {formatDateTime(formData.dateCreated)}</Typography>

                        {formData.failureReason && (
                            <Typography color="error">
                                <strong>{t('FAILURE_REASON')}:</strong> {formData.failureReason}
                            </Typography>
                        )}
                    </CardContent>
                </Card>
            </Grid>

            {/* ===== USER AGENT ===== */}
            <Grid size={12}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="subtitle2">
                            User Agent
                        </Typography>
                        <Divider sx={{ mb: 2 }} />
                        <Typography sx={{ wordBreak: 'break-word' }}>
                            {formData.userAgent}
                        </Typography>
                    </CardContent>
                </Card>
            </Grid>

        </Grid>
    );
};

export default LoginAuditForm;
