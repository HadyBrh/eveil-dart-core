import dayjs from 'dayjs';
import AuditLogForm from './AuditLogForm';
import AuditLogFilter from './AuditLogFilter';


export const AuditLogConfig = {
    resourceName: 'AuditLog',
    rowActions: { view: true, toggle: false, delete: false, restore: false }, selectable: false,

    hideAdd: true,
    hideDelete: true,
    hideRestore: true,
    hideEnableDisable: true,
    hideFilter: false,

    // 👇 IMPORTANT
    isReadOnly: true,

    initialForm: {
        tableName: '',
        action: '',
        userName: '',
        entityId: '',
        createdAt: '',
        ipAddress: '',
        userAgent: '',
        changedColumns: '',
        oldValues: '',
        newValues: ''
    },

    initialFilter: {
        tableName: '',
        action: '',
        userName: '',
        fromDate: null,
        toDate: null
    },

    apiEndpoints: {
        getPaged: '/api/AuditLog/GetPaged',
        get: '/api/AuditLog/Get', // optional if needed
        base: '/api/AuditLog'
    },

    columns: (t) => [
        { id: 'tableName', label: t('TABLE') },
        { id: 'action', label: t('ACTION') },
        { id: 'userName', label: t('USER') },
        {
            id: 'createdAt',
            label: t('DATE'),
            //render: (row) => dayjs(row.createdAt).format('DD/MM/YYYY HH:mm')
        },
        {
            id: 'actions',
            label: t('ACTIONS'),
        }
    ],

    validateForm: () => ({}),
    transformSubmitData: () => ({}),

    transformEditData: (row) => ({
        ...row,
        createdAt: dayjs(row.createdAt).format('DD/MM/YYYY HH:mm'),
        changedColumns: row.changedColumns
            ? JSON.parse(row.changedColumns).join(', ')
            : '',
        oldValues: row.oldValues
            ? JSON.stringify(JSON.parse(row.oldValues), null, 2)
            : '',
        newValues: row.newValues
            ? JSON.stringify(JSON.parse(row.newValues), null, 2)
            : ''
    }),

    getPagedPayload: (filterData, pageNumber, pageSize) => ({
        pageNumber,
        pageSize,
        tableName: filterData.tableName || null,
        action: filterData.action || null,
        userName: filterData.userName || null,
        fromDate: filterData.fromDate,
        toDate: filterData.toDate
    }),

    formStructure: AuditLogForm,
    filterStructure: AuditLogFilter
};


