import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Autocomplete, Box, Button, Checkbox, CircularProgress, Divider, FormControlLabel, IconButton,
    InputAdornment, MenuItem, TextField, Tooltip, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Plus, ShoppingBag, Trash2, Wand2 } from 'lucide-react';
import PageHeader from '../../../Components/ui/PageHeader';
import SectionCard from '../../../Components/ui/SectionCard';
import { useSnackbar } from '../../../Components/SnackbarProvider';
import { GetAction, PostAction } from '../../../Services/ApiService';
import { ORDER_CHANNELS, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, money } from '../../../Utilities/orderLabels';

/*
  Dashboard → Orders → New order
  For orders taken outside the website (WhatsApp, Instagram, in person, phone).
  The server checks everything again and calculates the final totals.
*/

let nextKey = 1;
const newLine = (product) => ({
    key: nextKey++,
    productId: product?.id ?? null,
    variantId: product?.variants?.length === 1 ? product.variants[0].id : '',
    colorId: product?.colors?.length === 1 ? product.colors[0].colorId : '',
    customName: '',
    unitPrice: product ? '' : '',          // empty = the product's own price
    quantity: 1,
});

const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

export default function NewOrderPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { showMessage } = useSnackbar();

    const [data, setData] = useState(null);           // { products, deliveryFee, freeDeliveryFrom }
    const [form, setForm] = useState({
        customerName: '', customerPhone: '', customerEmail: '', notifyCustomer: true,
        channel: 'WhatsApp', deliveryArea: '', deliveryAddress: '', deliveryNotes: '',
        paymentMethod: 'CashOnDelivery', paymentStatus: 'Unpaid', status: 'Confirmed',
        promoCode: '', extraDiscount: '', deliveryFee: '', internalNotes: '',
    });
    const [lines, setLines] = useState([]);
    const [promo, setPromo] = useState(null);         // { code, discount } after "Apply"
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [picker, setPicker] = useState(null);

    useEffect(() => {
        let alive = true;
        GetAction('/api/Order/NewOrderData').then((d) => alive && setData(d || { products: [] }));
        return () => { alive = false; };
    }, []);

    const productsById = useMemo(() => Object.fromEntries((data?.products || []).map((p) => [p.id, p])), [data]);
    const set = (field, value) => {
        setForm((f) => ({ ...f, [field]: value }));
        setErrors((e) => ({ ...e, [field]: undefined }));
        if (field === 'promoCode') setPromo(null);
    };
    const setLine = (key, patch) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

    // ---------------------------------------------------------------- totals (preview only)
    const priceOf = (l) => num(l.unitPrice) ?? (l.productId ? productsById[l.productId]?.price ?? 0 : 0);
    const subtotal = lines.reduce((s, l) => s + priceOf(l) * (Number(l.quantity) || 0), 0);
    const discount = Math.min(subtotal, (promo?.discount || 0) + (num(form.extraDiscount) || 0));
    const pickup = form.channel === 'InPerson';
    const autoFee = (() => {
        if (pickup || !data) return 0;
        const fee = Number(data.deliveryFee) || 0;
        const freeFrom = Number(data.freeDeliveryFrom) || 0;
        return fee <= 0 || (freeFrom > 0 && subtotal - discount >= freeFrom) ? 0 : fee;
    })();
    const deliveryFee = num(form.deliveryFee) ?? autoFee;
    const total = subtotal - discount + deliveryFee;

    const applyPromo = async () => {
        if (!form.promoCode.trim()) return;
        const res = await PostAction('/api/Store/ApplyPromo', { code: form.promoCode, subtotal }, { busy: false });
        if (res.success && res.data?.valid) { setPromo({ code: res.data.code, discount: res.data.discount }); setErrors((e) => ({ ...e, promoCode: undefined })); }
        else { setPromo(null); setErrors((e) => ({ ...e, promoCode: res.data?.message || res.error })); }
    };

    const submit = async () => {
        setSaving(true);
        const res = await PostAction('/api/Order/AddManual', {
            ...form,
            customerEmail: form.customerEmail || null,
            promoCode: form.promoCode || null,
            extraDiscount: num(form.extraDiscount),
            deliveryFee: num(form.deliveryFee),
            items: lines.map((l) => ({
                productId: l.productId,
                variantId: l.variantId || null,
                colorId: l.colorId || null,
                customName: l.productId ? null : l.customName,
                unitPrice: num(l.unitPrice),
                quantity: Number(l.quantity) || 0,
            })),
        });
        setSaving(false);
        if (res.success) {
            showMessage(`Order #${res.data.orderNumber} created (${money(res.data.total)}).`, 'success');
            navigate('/orders');
        } else {
            setErrors(res.fieldErrors || {});
            showMessage(res.error, 'error');
        }
    };

    if (!data) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;

    const field = (name, label, props = {}) => (
        <TextField fullWidth label={label} value={form[name]} onChange={(e) => set(name, e.target.value)}
            error={!!errors[name]} helperText={errors[name] || props.helperText} {...props} />
    );

    return (
        <Box>
            <PageHeader
                title={t('NEW_ORDER', 'New order')}
                subtitle="For orders taken on WhatsApp, Instagram, in person or by phone."
                icon={<ShoppingBag />}
                back="/orders"
            />

            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(320px, 1fr)' }, alignItems: 'start' }}>
                {/* ------------------------------------------------ left column */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <SectionCard title="Items" subtitle="Pick products from your catalog, or add a custom piece with its own name and price.">
                        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
                            <Autocomplete
                                sx={{ flex: 1, minWidth: 260 }}
                                options={data.products}
                                value={picker}
                                getOptionLabel={(p) => p.name}
                                onChange={(_, p) => { if (p) { setLines((ls) => [...ls, newLine(p)]); setErrors((e) => ({ ...e, items: undefined })); } setPicker(null); }}
                                renderOption={(props, p) => {
                                    const { key, ...rest } = props;
                                    return (
                                        <li key={key} {...rest}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%' }}>
                                                <Box sx={{ width: 36, height: 36, borderRadius: 1, overflow: 'hidden', bgcolor: 'action.hover', flexShrink: 0 }}>
                                                    {p.image && <img src={p.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                                                </Box>
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography variant="body2">{p.name}</Typography>
                                                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                                        {money(p.price)}{p.left != null ? ` · ${p.left} left` : ''}{!p.inStock ? ' · out of stock' : ''}{p.hidden ? ' · hidden from shop' : ''}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                        </li>
                                    );
                                }}
                                renderInput={(params) => <TextField {...params} label="Add a product" placeholder="Type to search…" />}
                            />
                            <Button variant="outlined" startIcon={<Wand2 size={16} />} onClick={() => setLines((ls) => [...ls, newLine(null)])}>
                                Custom piece
                            </Button>
                        </Box>

                        {errors.items && <Typography variant="body2" sx={{ color: 'error.main', mb: 1 }}>{errors.items}</Typography>}
                        {lines.length === 0 && (
                            <Typography variant="body2" sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}>No items yet.</Typography>
                        )}

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                            {lines.map((l) => {
                                const p = l.productId ? productsById[l.productId] : null;
                                return (
                                    <Box key={l.key} sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', flexWrap: 'wrap', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
                                        <Box sx={{ width: 48, height: 48, borderRadius: 1, overflow: 'hidden', bgcolor: 'action.hover', flexShrink: 0 }}>
                                            {p?.image && <img src={p.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                                        </Box>
                                        <Box sx={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: 1 }}>
                                            {p ? (
                                                <Typography variant="body2" sx={{ fontWeight: 600, pt: 0.5 }}>{p.name}</Typography>
                                            ) : (
                                                <TextField size="small" label="Custom piece name" value={l.customName} onChange={(e) => setLine(l.key, { customName: e.target.value })} />
                                            )}
                                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                                {p?.variants?.length > 0 && (
                                                    <TextField select size="small" label="Option" value={l.variantId} sx={{ minWidth: 130 }}
                                                        onChange={(e) => setLine(l.key, { variantId: e.target.value })}>
                                                        {p.variants.map((v) => <MenuItem key={v.id} value={v.id}>{v.label}{v.left != null ? ` (${v.left} left)` : v.inStock ? '' : ' (out)'}</MenuItem>)}
                                                    </TextField>
                                                )}
                                                {p?.colors?.length > 0 && (
                                                    <TextField select size="small" label="Color" value={l.colorId} sx={{ minWidth: 130 }}
                                                        onChange={(e) => setLine(l.key, { colorId: e.target.value })}>
                                                        {p.colors.map((c) => (
                                                            <MenuItem key={c.colorId} value={c.colorId}>
                                                                <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', background: c.hex, marginInlineEnd: 8, border: '1px solid rgba(0,0,0,.15)' }} />
                                                                {c.name}{c.inStock ? '' : ' (out)'}
                                                            </MenuItem>
                                                        ))}
                                                    </TextField>
                                                )}
                                            </Box>
                                        </Box>
                                        <TextField size="small" type="number" label="Qty" value={l.quantity} sx={{ width: 80 }}
                                            onChange={(e) => setLine(l.key, { quantity: e.target.value })}
                                            slotProps={{ htmlInput: { min: 1, max: 999 } }} />
                                        <TextField size="small" type="number" label="Price" value={l.unitPrice} sx={{ width: 120 }}
                                            placeholder={p ? String(p.price) : ''}
                                            onChange={(e) => setLine(l.key, { unitPrice: e.target.value })}
                                            slotProps={{ htmlInput: { min: 0, step: '0.01' }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> }, inputLabel: { shrink: true } }} />
                                        <Typography variant="body2" sx={{ width: 80, textAlign: 'end', pt: 1, fontWeight: 600 }}>
                                            {money(priceOf(l) * (Number(l.quantity) || 0))}
                                        </Typography>
                                        <Tooltip title="Remove">
                                            <IconButton aria-label="Remove item" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 size={18} /></IconButton>
                                        </Tooltip>
                                    </Box>
                                );
                            })}
                        </Box>
                    </SectionCard>

                    <SectionCard title="Customer">
                        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                            {field('customerName', 'Full name')}
                            {field('customerPhone', 'Phone', { placeholder: '+961 70 123 456' })}
                            {field('customerEmail', 'E-mail (optional)', { type: 'email', helperText: 'If it matches an account, the order shows in their "My orders".' })}
                            <FormControlLabel
                                control={<Checkbox checked={form.notifyCustomer} onChange={(e) => set('notifyCustomer', e.target.checked)} disabled={!form.customerEmail} />}
                                label="E-mail the order confirmation to the customer"
                            />
                        </Box>
                    </SectionCard>

                    <SectionCard title="Delivery">
                        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                            {field('channel', 'Order came from', {
                                select: true,
                                children: Object.entries(ORDER_CHANNELS).filter(([k]) => k !== 'Website').map(([k, label]) => <MenuItem key={k} value={k}>{label}</MenuItem>),
                                helperText: pickup ? 'Picked up in person — no delivery address or fee.' : undefined,
                            })}
                            {!pickup && field('deliveryArea', 'Area / city')}
                            {!pickup && field('deliveryAddress', 'Address', { multiline: true, minRows: 2, sx: { gridColumn: { sm: '1 / -1' } } })}
                            {field('deliveryNotes', 'Delivery notes (optional)', { multiline: true, minRows: 2, sx: { gridColumn: { sm: '1 / -1' } } })}
                        </Box>
                    </SectionCard>
                </Box>

                {/* ------------------------------------------------ right column */}
                <Box sx={{ position: { lg: 'sticky' }, top: { lg: 88 } }}>
                    <SectionCard title="Payment & total">
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {field('paymentMethod', t('PAYMENT_METHOD'), {
                                select: true,
                                children: Object.entries(PAYMENT_METHODS).map(([k, key]) => <MenuItem key={k} value={k}>{t(key)}</MenuItem>),
                            })}
                            {field('paymentStatus', t('PAYMENT_STATUS'), {
                                select: true,
                                children: Object.entries(PAYMENT_STATUSES).map(([k, s]) => <MenuItem key={k} value={k}>{t(s.key)}</MenuItem>),
                            })}
                            {field('status', t('ORDER_STATUS'), {
                                select: true,
                                children: Object.entries(ORDER_STATUSES).filter(([k]) => k !== 'Cancelled').map(([k, s]) => <MenuItem key={k} value={k}>{t(s.key)}</MenuItem>),
                            })}

                            <Box sx={{ display: 'flex', gap: 1 }}>
                                {field('promoCode', 'Promo code (optional)', { helperText: promo ? `−${money(promo.discount)} applied` : undefined })}
                                <Button variant="outlined" onClick={applyPromo} disabled={!form.promoCode.trim() || subtotal <= 0} sx={{ height: 56 }}>Apply</Button>
                            </Box>
                            {field('extraDiscount', 'Extra discount (optional)', {
                                type: 'number',
                                slotProps: { htmlInput: { min: 0, step: '0.01' }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } },
                            })}
                            {field('deliveryFee', 'Delivery fee', {
                                type: 'number',
                                placeholder: String(autoFee),
                                helperText: `Leave empty for the usual fee (${money(autoFee)}).`,
                                slotProps: { htmlInput: { min: 0, step: '0.01' }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> }, inputLabel: { shrink: true } },
                            })}

                            <Divider />
                            <Row label="Subtotal" value={money(subtotal)} />
                            {discount > 0 && <Row label="Discount" value={`−${money(discount)}`} />}
                            <Row label="Delivery" value={deliveryFee > 0 ? money(deliveryFee) : 'Free'} />
                            <Row label="Total" value={money(total)} strong />

                            {field('internalNotes', 'Staff notes (only you see these)', { multiline: true, minRows: 2 })}

                            <Button variant="contained" size="large" startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Plus size={18} />}
                                onClick={submit} disabled={saving || lines.length === 0}>
                                Create order
                            </Button>
                        </Box>
                    </SectionCard>
                </Box>
            </Box>
        </Box>
    );
}

function Row({ label, value, strong }) {
    return (
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant={strong ? 'subtitle1' : 'body2'} sx={{ fontWeight: strong ? 700 : 400 }}>{label}</Typography>
            <Typography variant={strong ? 'subtitle1' : 'body2'} sx={{ fontWeight: strong ? 700 : 500 }}>{value}</Typography>
        </Box>
    );
}
