import {
    Grid,
    Card,
    CardContent,
    Typography,
    Divider,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip
} from '@mui/material';
import { useTranslation } from 'react-i18next';

const AuditLogForm = ({ formData }) => {
    const { t } = useTranslation();

    function getChangedFields(oldJson, newJson) {
        if (!oldJson || !newJson) return [];

        let oldObj, newObj;

        try {
            oldObj = JSON.parse(oldJson);
            newObj = JSON.parse(newJson);
        } catch {
            return [];
        }

        return Object.keys(newObj)
            .filter(key => JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key]))
            .map(key => ({
                field: key,
                oldValue: oldObj[key],
                newValue: newObj[key]
            }));
    }

    const changes = getChangedFields(formData.oldValues, formData.newValues);

    return (
        <Grid container spacing={2}>

            {/* ===== SUMMARY ===== */}
            <Grid size={12}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="subtitle2">{t('AUDIT_SUMMARY')}</Typography>
                        <Divider sx={{ mb: 2 }} />

                        <Typography><strong>{t('TABLE')}:</strong> {formData.tableName}</Typography>
                        <Typography>
                            <strong>{t('ACTION')}:</strong>{' '}
                            <Chip
                                size="small"
                                label={formData.action}
                                color={
                                    formData.action === 'Added'
                                        ? 'success'
                                        : formData.action === 'Deleted'
                                            ? 'error'
                                            : 'warning'
                                }
                            />
                        </Typography>
                        <Typography><strong>{t('USER')}:</strong> {formData.userName}</Typography>
                        <Typography><strong>{t('DATE')}:</strong> {formData.createdAt}</Typography>
                        <Typography><strong>{t('ENTITY_ID')}:</strong> {formData.entityId}</Typography>
                    </CardContent>
                </Card>
            </Grid>

            {/* ===== CHANGES ===== */}
            <Grid size={12}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="subtitle2">{t('CHANGED_FIELDS')}</Typography>
                        <Divider sx={{ mb: 2 }} />

                        {changes.length === 0 ? (
                            <Typography sx={{
                                color: "text.secondary"
                            }}>No meaningful changes</Typography>
                        ) : (
                            <TableContainer>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell><strong>{t('FIELD')}</strong></TableCell>
                                        <TableCell><strong>{t('OLD_VALUE')}</strong></TableCell>
                                        <TableCell><strong>{t('NEW_VALUE')}</strong></TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {changes.map(row => (
                                        <TableRow key={row.field}>
                                            <TableCell>{row.field}</TableCell>
                                            <TableCell sx={{ color: 'error.main', wordBreak: 'break-word' }}>
                                                {String(row.oldValue)}
                                            </TableCell>
                                            <TableCell sx={{ color: 'success.main', wordBreak: 'break-word' }}>
                                                {String(row.newValue)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            </TableContainer>
                        )}
                    </CardContent>
                </Card>
            </Grid>

        </Grid>
    );
};

export default AuditLogForm;
