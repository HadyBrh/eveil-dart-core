import { Button } from '@mui/material';
import { Plus, Clock, PackageCheck, ThumbsUp, Truck, Wrench } from 'lucide-react';
import { GetAction, PostAction } from '../../../Services/ApiService';
import StatusChip from '../../../Components/ui/StatusChip';
import { ORDER_CHANNELS, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, money } from '../../../Utilities/orderLabels';
import OrderForm from './OrderForm';
import OrderFilter from './OrderFilter';

// Tiles above the table. Clicking one shows only orders in that status (click again to clear).
const TILES = [
    { status: 'Pending', icon: <Clock size={18} />, color: 'warning' },
    { status: 'Confirmed', icon: <ThumbsUp size={18} />, color: 'info' },
    { status: 'Preparing', icon: <Wrench size={18} />, color: 'info' },
    { status: 'Shipped', icon: <Truck size={18} />, color: 'primary' },
    { status: 'Delivered', icon: <PackageCheck size={18} />, color: 'success' },
];

export const OrderConfig = {
    resourceName: 'Order',
    title: 'ORDERS',
    formMaxWidth: 'md',
    hideAdd: true,                         // customers create orders, not the admin
    selectable: false,                     // no bulk delete / bulk toggle for orders
    rowActions: { edit: true, toggle: false, delete: false, restore: false },
    displayName: (row) => `#${row.orderNumber}`,
    initialForm: { status: 'Pending', paymentStatus: 'Unpaid', internalNotes: '' },
    initialFilter: { search: '', status: '' },
    apiEndpoints: {
        getPaged: '/api/Order/GetPaged',
        update: '/api/Order/Update',
        base: '/api/Order',
    },
    statsCards: async ({ t }) => {
        const counts = (await GetAction('/api/Order/GetStats')) || {};
        return TILES.map(tile => ({
            key: tile.status,
            label: t(ORDER_STATUSES[tile.status].key),
            value: counts[tile.status] ?? 0,
            icon: tile.icon,
            color: tile.color,
            filter: () => ({ status: tile.status }),
        }));
    },
    // "New order" (orders taken on WhatsApp, Instagram, in person…) + a dev-only test-order button
    headerActions: ({ t, navigate, reload }) => (
        <>
            {import.meta.env.DEV && (
                <Button variant="outlined" onClick={async () => {
                    const res = await PostAction('/api/Order/CreateTestOrder', {});
                    if (res.success) reload(); else alert(res.error);
                }}>
                    {t('CREATE_TEST_ORDER')}
                </Button>
            )}
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => navigate('/orders/new')}>
                {t('NEW_ORDER', 'New order')}
            </Button>
        </>
    ),
    columns: (t) => [
        {
            id: 'orderNumber',
            label: t('ORDER_NUMBER'),
            render: (row) => (
                <div>
                    <strong>#{row.orderNumber}</strong>
                    {row.channel && row.channel !== 'Website' && <div><small style={{ opacity: 0.7 }}>{ORDER_CHANNELS[row.channel] || row.channel}</small></div>}
                </div>
            ),
        },
        { id: 'dateCreated', label: t('DATE') },
        {
            id: 'customerName',
            label: t('CUSTOMER'),
            render: (row) => (
                <div>
                    <div>{row.customerName}</div>
                    <small style={{ opacity: 0.7 }}>{row.customerPhone}</small>
                </div>
            ),
        },
        { id: 'itemCount', label: t('ITEMS') },
        { id: 'total', label: t('TOTAL'), render: (row) => money(row.total) },
        {
            id: 'paymentStatus',
            label: t('PAYMENT'),
            render: (row) => {
                const p = PAYMENT_STATUSES[row.paymentStatus] || PAYMENT_STATUSES.Unpaid;
                return (
                    <div>
                        <StatusChip label={t(p.key)} color={p.color} />
                        <div><small style={{ opacity: 0.7 }}>{t(PAYMENT_METHODS[row.paymentMethod] || row.paymentMethod)}</small></div>
                    </div>
                );
            },
        },
        {
            id: 'status',
            label: t('STATUS'),
            render: (row) => {
                const s = ORDER_STATUSES[row.status] || ORDER_STATUSES.Pending;
                return <StatusChip label={t(s.key)} color={s.color} />;
            },
        },
        { id: 'actions', label: t('ACTIONS'), minWidth: 120 },
    ],
    // Keep the whole order (for the read-only summary) + the 3 editable fields
    transformEditData: (item) => ({
        ...item,
        internalNotes: item.internalNotes || '',
    }),
    // Send only what the admin is allowed to change
    transformSubmitData: (formData) => ({
        id: formData.id,
        status: formData.status,
        paymentStatus: formData.paymentStatus,
        internalNotes: formData.internalNotes,
    }),
    getPagedPayload: (filterData, pageNumber, pageSize) => ({
        pageNumber,
        pageSize,
        search: filterData.search,
        filterColumn: filterData.status ? 'Status' : null,
        filterValue: filterData.status || null,
    }),
    formStructure: OrderForm,
    filterStructure: OrderFilter,
};
