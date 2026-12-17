import { useEffect, useRef, useState } from 'react';
import {
    Box, Button, Chip, FormControlLabel, FormHelperText, IconButton, InputAdornment,
    MenuItem, Switch, TextField, Tooltip, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { PostAction } from '../../../Services/ApiService';
import ColorSwatch from '../../../Components/ColorSwatch';

// A titled block inside the form
const Section = ({ title, hint, children }) => (
    <div className="col-12 mt-4">
        <Typography variant="subtitle1" fontWeight={600}>{title}</Typography>
        {hint && <Typography variant="body2" color="text.secondary">{hint}</Typography>}
        <div className="mt-2">{children}</div>
    </div>
);

// Moves item `from` to position `to` in a list (used to reorder photos)
const move = (list, from, to) => {
    const copy = [...list];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    return copy;
};

// HyvePage calls `formStructure(props)` as a plain function. Returning a real component here
// gives the form its own safe place for state (the "uploading…" flag).
const ProductForm = (props) => <ProductFormBody {...props} />;

const ProductFormBody = ({ formData, setFormData, errors, auxData }) => {
    const { t } = useTranslation();
    const [uploadError, setUploadError] = useState('');
    const fileInput = useRef(null);

    // Uploads take time; meanwhile the admin may keep typing. `latest` always holds the newest
    // form values, so when the upload finishes we don't throw away what they typed.
    const latest = useRef(formData);
    useEffect(() => { latest.current = formData; }, [formData]);

    const set = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });
    const setChecked = (field) => (e) => setFormData({ ...formData, [field]: e.target.checked });

    // ---------------------------------------------------------------- photos
    const onPickFiles = async (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';                              // lets you pick the same file again later
        setUploadError('');
        const uploaded = [];
        for (const file of files) {
            const body = new FormData();
            body.append('file', file);
            const res = await PostAction('/api/Product/UploadImage', body);
            if (res.success) uploaded.push({ url: res.data.url, alt: '' });
            else setUploadError(`${file.name}: ${res.error}`);
        }
        if (uploaded.length)
            setFormData({ ...latest.current, images: [...latest.current.images, ...uploaded] });
    };
    const setImages = (images) => setFormData({ ...formData, images });

    // ---------------------------------------------------------------- colors
    const selectedColor = (id) => formData.colorOptions.find(c => c.colorId === id);
    const toggleColor = (id) => setFormData({
        ...formData,
        colorOptions: selectedColor(id)
            ? formData.colorOptions.filter(c => c.colorId !== id)
            : [...formData.colorOptions, { colorId: id, inStock: true }],
    });
    const setColorStock = (id, inStock) => setFormData({
        ...formData,
        colorOptions: formData.colorOptions.map(c => (c.colorId === id ? { ...c, inStock } : c)),
    });

    // ---------------------------------------------------------------- variants
    const setVariant = (i, patch) => setFormData({
        ...formData,
        variants: formData.variants.map((v, idx) => (idx === i ? { ...v, ...patch } : v)),
    });
    const addVariant = () => setFormData({ ...formData, variants: [...formData.variants, { label: '', sku: '', inStock: true, stockQuantity: 0 }] });
    const removeVariant = (i) => setFormData({ ...formData, variants: formData.variants.filter((_, idx) => idx !== i) });

    const categories = auxData?.categories || [];
    const colors = auxData?.colors || [];

    return (
        <div className="row mb-3">
            {/* ---------------- Basics ---------------- */}
            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('NAME')} value={formData.name} onChange={set('name')}
                    error={!!errors.name} helperText={errors.name} />
            </div>
            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('SLUG')} value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase() })}
                    error={!!errors.slug} helperText={errors.slug || t('SLUG_HELP')} />
            </div>
            <div className="mt-3 col-sm-12 col-md-4">
                <TextField select fullWidth label={t('CATEGORY')} value={formData.categoryId} onChange={set('categoryId')}
                    error={!!errors.categoryId} helperText={errors.categoryId}>
                    <MenuItem value=""><em>{t('NONE')}</em></MenuItem>
                    {categories.map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
            </div>
            <div className="mt-3 col-sm-6 col-md-4">
                <TextField fullWidth type="number" label={t('PRICE')} value={formData.price} onChange={set('price')}
                    error={!!errors.price} helperText={errors.price}
                    slotProps={{ htmlInput: { min: 0, step: 0.01 }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
            </div>
            <div className="mt-3 col-sm-6 col-md-4">
                <TextField fullWidth type="number" label={t('COMPARE_AT_PRICE')} value={formData.compareAtPrice} onChange={set('compareAtPrice')}
                    error={!!errors.compareAtPrice} helperText={errors.compareAtPrice || t('COMPARE_AT_PRICE_HELP')}
                    slotProps={{ htmlInput: { min: 0, step: 0.01 }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
            </div>
            <div className="mt-3 col-12">
                <TextField fullWidth multiline minRows={3} label={t('DESCRIPTION')} value={formData.description} onChange={set('description')} />
            </div>

            {/* ---------------- Arabic shop (optional: empty = the English is shown) ---------------- */}
            <div className="mt-3 col-sm-12 col-md-6">
                <TextField fullWidth label={t('NAME_AR')} value={formData.nameAr || ''} onChange={set('nameAr')} inputProps={{ dir: 'rtl' }}
                    error={!!errors.nameAr} helperText={errors.nameAr || t('NAME_AR_HELP')} />
            </div>
            <div className="mt-3 col-12">
                <TextField fullWidth multiline minRows={3} label={t('DESCRIPTION_AR')} value={formData.descriptionAr || ''} onChange={set('descriptionAr')} inputProps={{ dir: 'rtl' }} />
            </div>
            <div className="mt-2 col-12 d-flex flex-wrap gap-4">
                {/* With stock counting on, "In stock" is worked out from the numbers */}
                {!formData.trackStock && <FormControlLabel control={<Switch checked={formData.inStock} onChange={setChecked('inStock')} />} label={t('IN_STOCK')} />}
                <FormControlLabel control={<Switch checked={formData.featured} onChange={setChecked('featured')} />} label={t('FEATURED_ON_HOME')} />
            </div>

            {/* ---------------- Photos ---------------- */}
            <Section title={t('PHOTOS')} hint={t('PHOTOS_HINT')}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                    {formData.images.map((img, i) => (
                        <Box key={img.url} sx={{ position: 'relative', width: 120, border: 1, borderColor: i === 0 ? 'primary.main' : 'divider', borderRadius: 1.5, overflow: 'hidden' }}>
                            <img src={img.url} alt="" style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }} />
                            {i === 0 && <Chip size="small" color="primary" label={t('COVER')} sx={{ position: 'absolute', top: 4, insetInlineStart: 4 }} />}
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 0.25 }}>
                                <IconButton size="small" disabled={i === 0} onClick={() => setImages(move(formData.images, i, i - 1))} aria-label={t('MOVE_LEFT')}><ArrowLeft size={16} /></IconButton>
                                <IconButton size="small" color="error" onClick={() => setImages(formData.images.filter((_, idx) => idx !== i))} aria-label={t('REMOVE')}><X size={16} /></IconButton>
                                <IconButton size="small" disabled={i === formData.images.length - 1} onClick={() => setImages(move(formData.images, i, i + 1))} aria-label={t('MOVE_RIGHT')}><ArrowRight size={16} /></IconButton>
                            </Box>
                        </Box>
                    ))}
                    <Button variant="outlined" onClick={() => fileInput.current?.click()}
                        sx={{ width: 120, height: 152, flexDirection: 'column', gap: 1 }}>
                        <ImagePlus size={24} />
                        {t('ADD_PHOTOS')}
                    </Button>
                    <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={onPickFiles} />
                </Box>
                {(errors.images || uploadError) && <FormHelperText error>{errors.images || uploadError}</FormHelperText>}
            </Section>

            {/* ---------------- Colors ---------------- */}
            <Section title={t('COLORS')} hint={colors.length ? t('PRODUCT_COLORS_HINT') : t('PRODUCT_NO_COLORS')}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {colors.map(c => (
                        <Chip key={c.id} clickable onClick={() => toggleColor(c.id)}
                            variant={selectedColor(c.id) ? 'filled' : 'outlined'}
                            color={selectedColor(c.id) ? 'primary' : 'default'}
                            label={<><ColorSwatch hex={c.hex} size={14} showCode={false} />{c.name}</>}
                            sx={{ '& .MuiChip-label': { display: 'flex', gap: 1, alignItems: 'center' } }} />
                    ))}
                </Box>
                {formData.colorOptions.length > 0 && (
                    <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {formData.colorOptions.map(opt => {
                            const c = colors.find(x => x.id === opt.colorId);
                            return (
                                <FormControlLabel key={opt.colorId}
                                    control={<Switch size="small" checked={opt.inStock} onChange={(e) => setColorStock(opt.colorId, e.target.checked)} />}
                                    label={<span className="d-inline-flex gap-2 align-items-center">{c && <ColorSwatch hex={c.hex} size={14} showCode={false} />}{c?.name || '?'} — {t(opt.inStock ? 'IN_STOCK' : 'OUT_OF_STOCK')}</span>} />
                            );
                        })}
                    </Box>
                )}
                {errors.colorOptions && <FormHelperText error>{errors.colorOptions}</FormHelperText>}
            </Section>

            {/* ---------------- Variants ---------------- */}
            <Section title={t('PRODUCT_OPTIONS')} hint={t('PRODUCT_OPTIONS_HINT')}>
                {formData.variants.map((v, i) => (
                    <div key={i} className="row g-2 align-items-center mb-2">
                        <div className="col-12 col-md-5">
                            <TextField fullWidth size="small" label={t('OPTION_NAME')} value={v.label}
                                onChange={(e) => setVariant(i, { label: e.target.value })} error={!!errors.variants && !v.label?.trim()} />
                        </div>
                        <div className="col-8 col-md-4">
                            <TextField fullWidth size="small" label={t('SKU_OPTIONAL')} value={v.sku}
                                onChange={(e) => setVariant(i, { sku: e.target.value })} />
                        </div>
                        <div className="col-4 col-md-3 d-flex align-items-center justify-content-end">
                            {formData.trackStock ? (
                                <TextField size="small" type="number" label="Qty" value={v.stockQuantity} sx={{ width: 90 }}
                                    onChange={(e) => setVariant(i, { stockQuantity: e.target.value })}
                                    slotProps={{ htmlInput: { min: 0, step: 1 } }} />
                            ) : (
                                <Tooltip title={t('IN_STOCK')}>
                                    <Switch checked={v.inStock} onChange={(e) => setVariant(i, { inStock: e.target.checked })} />
                                </Tooltip>
                            )}
                            <IconButton color="error" onClick={() => removeVariant(i)} aria-label={t('REMOVE')}><Trash2 size={18} /></IconButton>
                        </div>
                    </div>
                ))}
                <Button size="small" startIcon={<Plus size={16} />} onClick={addVariant}>{t('ADD_OPTION')}</Button>
                {errors.variants && <FormHelperText error>{errors.variants}</FormHelperText>}
            </Section>

            {/* ---------------- Stock ---------------- */}
            <Section title="Stock" hint="Leave counting off for pieces made to order. Turn it on to sell only what you have: each order takes pieces off, a cancelled order puts them back, and you get an e-mail when it runs low.">
                <FormControlLabel control={<Switch checked={!!formData.trackStock} onChange={setChecked('trackStock')} />} label="Count stock for this product" />
                {formData.trackStock && (
                    <div className="row g-3 mt-1">
                        {formData.variants.length === 0 ? (
                            <div className="col-6 col-md-4">
                                <TextField fullWidth type="number" label="Pieces in stock" value={formData.stockQuantity} onChange={set('stockQuantity')}
                                    error={!!errors.stockQuantity} helperText={errors.stockQuantity}
                                    slotProps={{ htmlInput: { min: 0, step: 1 } }} />
                            </div>
                        ) : (
                            <div className="col-12"><FormHelperText>This product has options: enter the quantity next to each option above.</FormHelperText></div>
                        )}
                        <div className="col-6 col-md-4">
                            <TextField fullWidth type="number" label="Warn me at" value={formData.lowStockAlert} onChange={set('lowStockAlert')}
                                error={!!errors.lowStockAlert} helperText={errors.lowStockAlert || 'E-mail when this many or fewer are left'}
                                slotProps={{ htmlInput: { min: 0, step: 1 } }} />
                        </div>
                    </div>
                )}
            </Section>

            {/* ---------------- Dimensions ---------------- */}
            <Section title={t('DIMENSIONS')} hint={t('DIMENSIONS_HINT')}>
                <div className="row g-2">
                    {['heightCm', 'widthCm', 'depthCm'].map(d => (
                        <div key={d} className="col-12 col-md-4">
                            <TextField fullWidth type="number" label={t(d.replace('Cm', '').toUpperCase())} value={formData[d]} onChange={set(d)}
                                error={!!errors[d]} helperText={errors[d]}
                                slotProps={{ htmlInput: { min: 0, step: 0.1 }, input: { endAdornment: <InputAdornment position="end">cm</InputAdornment> } }} />
                        </div>
                    ))}
                </div>
            </Section>
        </div>
    );
};

export default ProductForm;
