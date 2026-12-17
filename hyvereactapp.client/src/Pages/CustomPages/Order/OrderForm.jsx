import { Box, Divider, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ORDER_CHANNELS, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, money } from '../../../Utilities/orderLabels';

// A label + value pair in the summary
const Info = ({ label, children }) => (
    <div className="col-12 col-md-6 mt-2">
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{children || '—'}</Typography>
    </div>
);

// Top: what the customer ordered (read-only). Bottom: what the admin can change.
const OrderForm = ({ formData, setFormData, errors }) => {
    const { t } = useTranslation();
    const o = formData;

    return (
        <div className="row mb-3">
            <div className="col-12">
                <Typography variant="h6">#{o.orderNumber} <small style={{ opacity: 0.6, fontSize: '0.8rem' }}>{o.dateCreated}</small></Typography>
            </div>

            <Info label={t('CUSTOMER')}>{o.customerName}</Info>
            <Info label={t('PHONE')}>{o.customerPhone}</Info>
            <Info label={t('EMAIL')}>{o.customerEmail}</Info>
            <Info label={t('PAYMENT_METHOD')}>{t(PAYMENT_METHODS[o.paymentMethod] || o.paymentMethod)}</Info>
            <Info label={t('DELIVERY_AREA')}>{o.deliveryArea}</Info>
            <Info label={t('DELIVERY_ADDRESS')}>{o.deliveryAddress}</Info>
            {o.deliveryNotes && <Info label={t('DELIVERY_NOTES')}>{o.deliveryNotes}</Info>}
            <Info label={t('ORDER_CHANNEL', 'Came from')}>
                {ORDER_CHANNELS[o.channel] || o.channel || 'Website'}{o.createdBy ? ` — added by ${o.createdBy}` : ''}
            </Info>

            <div className="col-12 mt-3">
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>{t('PRODUCT')}</TableCell>
                            <TableCell align="right">{t('QUANTITY')}</TableCell>
                            <TableCell align="right">{t('PRICE')}</TableCell>
                            <TableCell align="right">{t('TOTAL')}</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {(o.items || []).map((i, idx) => (
                            <TableRow key={idx}>
                                <TableCell>
                                    {i.productName}
                                    {(i.variantLabel || i.colorLabel) && (
                                        <div><small style={{ opacity: 0.7 }}>{[i.variantLabel, i.colorLabel].filter(Boolean).join(' · ')}</small></div>
                                    )}
                                </TableCell>
                                <TableCell align="right">{i.quantity}</TableCell>
                                <TableCell align="right">{money(i.unitPrice)}</TableCell>
                                <TableCell align="right">{money(i.lineTotal)}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>

                <Box sx={{ ml: 'auto', mt: 1.5, maxWidth: 280, display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 0.5, fontSize: 14 }}>
                    <span>{t('SUBTOTAL')}</span><span>{money(o.subtotal)}</span>
                    <span>{t('DELIVERY_FEE')}</span><span>{money(o.deliveryFee)}</span>
                    {Number(o.discount) > 0 && <><span>{t('DISCOUNT')} {o.promoCode && <code>{o.promoCode}</code>}</span><span>−{money(o.discount)}</span></>}
                    <strong>{t('TOTAL')}</strong><strong>{money(o.total)}</strong>
                </Box>
            </div>

            <div className="col-12 mt-3"><Divider /></div>

            {/* ---------------- What the admin can change ---------------- */}
            <div className="mt-3 col-12 col-md-6">
                <TextField select fullWidth label={t('ORDER_STATUS')} value={o.status}
                    onChange={(e) => setFormData({ ...o, status: e.target.value })}
                    error={!!errors.status} helperText={errors.status}>
                    {Object.entries(ORDER_STATUSES).map(([value, s]) => <MenuItem key={value} value={value}>{t(s.key)}</MenuItem>)}
                </TextField>
            </div>
            <div className="mt-3 col-12 col-md-6">
                <TextField select fullWidth label={t('PAYMENT_STATUS')} value={o.paymentStatus}
                    onChange={(e) => setFormData({ ...o, paymentStatus: e.target.value })}
                    error={!!errors.paymentStatus} helperText={errors.paymentStatus}>
                    {Object.entries(PAYMENT_STATUSES).map(([value, s]) => <MenuItem key={value} value={value}>{t(s.key)}</MenuItem>)}
                </TextField>
            </div>
            <div className="mt-3 col-12">
                <TextField fullWidth multiline minRows={2} label={t('INTERNAL_NOTES')} value={o.internalNotes}
                    onChange={(e) => setFormData({ ...o, internalNotes: e.target.value })}
                    helperText={t('INTERNAL_NOTES_HELP')} />
            </div>
        </div>
    );
};

export default OrderForm;
