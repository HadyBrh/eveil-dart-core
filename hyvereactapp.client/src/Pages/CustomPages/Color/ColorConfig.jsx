import ColorForm from './ColorForm';
import ColorFilter from './ColorFilter';
import ColorSwatch from '../../../Components/ColorSwatch';

const HEX_RE = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

export const ColorConfig = {
    resourceName: 'Color',
    title: 'COLORS',
    initialForm: {
        name: '',
        nameAr: '',
        hex: '#5C3D2E',
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Color/GetPaged',
        create: '/api/Color/Add',
        update: '/api/Color/Update',
        delete: '/api/Color/Delete',
        restore: '/api/Color/Restore',
        enableDisable: '/api/Color/EnableDisable',
        base: '/api/Color',
    },
    columns: (t) => [
        { id: 'name', label: t('NAME') },
        // `render` lets a column show anything, not just the raw text
        { id: 'hex', label: t('COLOR'), render: (row) => <ColorSwatch hex={row.hex} /> },
        { id: 'actions', label: t('ACTIONS'), minWidth: 200 },
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        if (!formData.name?.trim()) errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
        if (!HEX_RE.test(formData.hex?.trim() || '')) errors.hex = t('ERR_HEX_FORMAT');
        return errors;
    },
    transformEditData: (item) => ({
        id: item.id,
        name: item.name,
        nameAr: item.nameAr || '',
        hex: item.hex,
    }),
    getPagedPayload: (filterData, pageNumber, pageSize) => ({
        pageNumber,
        pageSize,
        search: filterData.search,
    }),
    formStructure: ColorForm,
    filterStructure: ColorFilter,
};
