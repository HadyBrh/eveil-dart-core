import { GetAction } from '../../../Services/ApiService';
import StatusChip from '../../../Components/ui/StatusChip';
import ProductForm from './ProductForm';
import ProductFilter from './ProductFilter';

const money = (v) => (v == null || v === '' ? '' : `$${Number(v).toFixed(2)}`);
const emptyToNull = (v) => (v === '' || v == null ? null : Number(v));
const nullToEmpty = (v) => (v == null ? '' : v);

export const ProductConfig = {
    resourceName: 'Product',
    title: 'PRODUCTS',
    formMaxWidth: 'lg',                 // big dialog: this form has a lot in it
    initialForm: {
        name: '',
        nameAr: '',
        slug: '',
        categoryId: '',
        price: '',
        compareAtPrice: '',
        description: '',
        descriptionAr: '',
        heightCm: '',
        widthCm: '',
        depthCm: '',
        inStock: true,
        trackStock: false,              // count pieces (see the "Stock" section of the form)
        stockQuantity: 0,
        lowStockAlert: 2,
        featured: false,
        images: [],                     // [{ url, alt }]  — first = cover
        variants: [],                   // [{ label, sku, inStock }]
        colorOptions: [],               // [{ colorId, inStock }]
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Product/GetPaged',
        create: '/api/Product/Add',
        update: '/api/Product/Update',
        delete: '/api/Product/Delete',
        restore: '/api/Product/Restore',
        enableDisable: '/api/Product/EnableDisable',
        base: '/api/Product',
    },
    // Loaded once when the page opens → available as `auxData` in the form
    getFormData: async () => {
        const res = await GetAction('/api/Product/GetFormData');
        return { categories: res?.categories || [], colors: res?.colors || [] };
    },
    columns: (t) => [
        {
            id: 'coverUrl',
            label: t('PHOTO'),
            sortable: false,
            render: (row) => row.coverUrl
                ? <img src={row.coverUrl} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }} />
                : '—',
        },
        { id: 'name', label: t('NAME') },
        { id: 'categoryName', label: t('CATEGORY'), render: (row) => row.categoryName || '—' },
        {
            id: 'price',
            label: t('PRICE'),
            render: (row) => (
                <span>
                    {money(row.price)}
                    {row.compareAtPrice && <s style={{ opacity: 0.55, marginInlineStart: 6 }}>{money(row.compareAtPrice)}</s>}
                </span>
            ),
        },
        {
            id: 'inStock',
            label: t('STOCK'),
            render: (row) => {
                // Counted products show how many are left
                const counts = row.trackStock ? (row.variants?.length ? row.variants.map(v => v.stockQuantity) : [row.stockQuantity]) : null;
                const total = counts?.reduce((a, b) => a + b, 0);
                const low = counts?.some(c => c <= row.lowStockAlert);
                return (
                    <div>
                        <StatusChip label={t(row.inStock ? 'IN_STOCK' : 'OUT_OF_STOCK')} color={row.inStock ? (low ? 'warning' : 'success') : 'error'} />
                        {counts && <div><small style={{ opacity: 0.75 }}>{total} left{row.variants?.length ? ` (${row.variants.map(v => `${v.label} ${v.stockQuantity}`).join(', ')})` : ''}</small></div>}
                    </div>
                );
            },
        },
        {
            id: 'featured',
            label: t('FEATURED'),
            render: (row) => (row.featured ? <StatusChip label={t('FEATURED')} color="info" /> : '—'),
        },
        { id: 'actions', label: t('ACTIONS'), minWidth: 200 },
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        const price = Number(formData.price);
        if (!formData.name?.trim()) errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
        if (formData.slug && !/^[a-z0-9-]+$/.test(formData.slug)) errors.slug = t('ERR_SLUG_FORMAT');
        if (formData.price === '' || isNaN(price) || price <= 0) errors.price = t('ERR_PRICE_POSITIVE');
        if (formData.compareAtPrice !== '' && Number(formData.compareAtPrice) <= price) errors.compareAtPrice = t('ERR_COMPARE_PRICE');
        for (const d of ['heightCm', 'widthCm', 'depthCm'])
            if (formData[d] !== '' && !(Number(formData[d]) > 0)) errors[d] = t('ERR_POSITIVE_NUMBER');
        if (formData.images.length === 0) errors.images = t('ERR_PRODUCT_PHOTO_REQUIRED');
        if (formData.variants.some(v => !v.label?.trim())) errors.variants = t('ERR_VARIANT_LABEL');
        if (formData.trackStock) {
            const bad = (v) => v === '' || !Number.isInteger(Number(v)) || Number(v) < 0;
            if (formData.variants.length === 0 && bad(formData.stockQuantity)) errors.stockQuantity = 'Enter 0 or more.';
            if (formData.variants.some(v => bad(v.stockQuantity))) errors.variants = 'Enter a quantity (0 or more) for every option.';
            if (bad(formData.lowStockAlert)) errors.lowStockAlert = 'Enter 0 or more.';
        }
        return errors;
    },
    // Form → server: empty boxes become null, text numbers become real numbers
    transformSubmitData: (formData) => ({
        ...formData,
        categoryId: formData.categoryId || null,
        price: Number(formData.price),
        compareAtPrice: emptyToNull(formData.compareAtPrice),
        heightCm: emptyToNull(formData.heightCm),
        widthCm: emptyToNull(formData.widthCm),
        depthCm: emptyToNull(formData.depthCm),
        stockQuantity: Number(formData.stockQuantity) || 0,
        lowStockAlert: Number(formData.lowStockAlert) || 0,
        variants: formData.variants.map(v => ({ ...v, stockQuantity: Number(v.stockQuantity) || 0 })),
    }),
    // Server → form: nulls become empty boxes
    transformEditData: (item) => ({
        id: item.id,
        name: item.name,
        nameAr: item.nameAr || '',
        slug: item.slug,
        categoryId: item.categoryId || '',
        price: item.price,
        compareAtPrice: nullToEmpty(item.compareAtPrice),
        description: item.description || '',
        descriptionAr: item.descriptionAr || '',
        heightCm: nullToEmpty(item.heightCm),
        widthCm: nullToEmpty(item.widthCm),
        depthCm: nullToEmpty(item.depthCm),
        inStock: item.inStock,
        trackStock: !!item.trackStock,
        stockQuantity: item.stockQuantity ?? 0,
        lowStockAlert: item.lowStockAlert ?? 2,
        featured: item.featured,
        images: (item.images || []).map(i => ({ url: i.url, alt: i.alt || '' })),
        variants: (item.variants || []).map(v => ({ id: v.id, label: v.label, sku: v.sku || '', inStock: v.inStock, stockQuantity: v.stockQuantity ?? 0 })),
        colorOptions: (item.colorOptions || []).map(c => ({ colorId: c.colorId, inStock: c.inStock })),
    }),
    getPagedPayload: (filterData, pageNumber, pageSize) => ({
        pageNumber,
        pageSize,
        search: filterData.search,
    }),
    formStructure: ProductForm,
    filterStructure: ProductFilter,
};
