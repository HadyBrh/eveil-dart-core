// Pages/LoginAudit/LoginAuditConfig.js
import dayjs from 'dayjs';
import LoginAuditForm from './LoginAuditForm';
import StatusChip from '../../../Components/ui/StatusChip';
import LoginAuditFilter from './LoginAuditFilter';

export const LoginAuditConfig = {
    resourceName: 'LoginAudit',
    rowActions: { view: true, toggle: false, delete: false, restore: false }, selectable: false,

    hideAdd: true,
    hideDelete: true,
    hideRestore: true,
    hideEnableDisable: true,
    hideFilter: false,

    isReadOnly: true,

    initialForm: {
        userName: '',
        platform: '',
        deviceType: '',
        os: '',
        browser: '',
        ipAddress: '',
        userAgent: '',
        result: '',
        failureReason: '',
        dateCreated: ''
    },

    initialFilter: {
        userName: '',
        platform: '',
        result: '',
        fromDate: null,
        toDate: null
    },

    apiEndpoints: {
        getPaged: '/api/LoginAudit/GetPaged',
        base: '/api/LoginAudit'
    },

    columns: (t) => [
        { id: 'userName', label: t('USER') },
        { id: 'platform', label: t('PLATFORM') },
        { id: 'deviceType', label: t('DEVICE_TYPE') },
        {
            id: 'result',
            label: t('RESULT'),
            // Success / VerificationRequired / Failed / Locked / Blocked IP (failed sign-in protection)
            render: (row) => (
                <StatusChip
                    label={t(`LOGIN_RESULT_${String(row.result || '').replace(/\s+/g, '')}`, row.result)}
                    color={({ Success: 'success', VerificationRequired: 'info', Failed: 'warning', Locked: 'error', 'Blocked IP': 'error' })[row.result] || 'default'}
                />
            )
        },
        {
            id: 'dateCreated',
            label: t('DATE'),
            //render: (row) => dayjs(row.dateCreated).format('DD/MM/YYYY HH:mm')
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
        dateCreated: dayjs(row.dateCreated).format('DD/MM/YYYY HH:mm')
    }),

    getPagedPayload: (filterData, pageNumber, pageSize) => ({
        pageNumber,
        pageSize,
        userName: filterData.userName || null,
        platform: filterData.platform || null,
        result: filterData.result || null,
        fromDate: filterData.fromDate,
        toDate: filterData.toDate
    }),

    formStructure: LoginAuditForm,
    filterStructure: LoginAuditFilter
};
