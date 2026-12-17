import CategoryForm from './CategoryForm';
import CategoryFilter from './CategoryFilter';

// Everything HyvePage needs to build the Categories screen (table + add/edit dialog + filter).
export const CategoryConfig = {
    resourceName: 'Category',
    title: 'CATEGORIES',
    initialForm: {
        name: '',
        nameAr: '',
        slug: '',
        sortOrder: 0,
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Category/GetPaged',
        create: '/api/Category/Add',
        update: '/api/Category/Update',
        delete: '/api/Category/Delete',
        restore: '/api/Category/Restore',
        enableDisable: '/api/Category/EnableDisable',
        base: '/api/Category',
    },
    columns: (t) => [
        { id: 'name', label: t('NAME') },
        { id: 'slug', label: t('SLUG') },
        { id: 'sortOrder', label: t('SORT_ORDER') },
        { id: 'actions', label: t('ACTIONS'), minWidth: 200 },
    ],
    // Quick checks in the browser (the server checks again, including "slug already used").
    validateForm: (formData, auxData, t) => {
        const errors = {};
        if (!formData.name?.trim()) errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
        if (formData.slug && !/^[a-z0-9-]+$/.test(formData.slug)) errors.slug = t('ERR_SLUG_FORMAT');
        if (formData.sortOrder !== '' && isNaN(Number(formData.sortOrder))) errors.sortOrder = t('ERR_SORT_ORDER_NUMBER');
        return errors;
    },
    transformSubmitData: (formData) => ({
        ...formData,
        sortOrder: Number(formData.sortOrder) || 0,
    }),
    transformEditData: (item) => ({
        id: item.id,
        name: item.name,
        nameAr: item.nameAr || '',
        slug: item.slug,
        sortOrder: item.sortOrder,
    }),
    getPagedPayload: (filterData, pageNumber, pageSize) => ({
        pageNumber,
        pageSize,
        search: filterData.search,
    }),
    formStructure: CategoryForm,
    filterStructure: CategoryFilter,
};
