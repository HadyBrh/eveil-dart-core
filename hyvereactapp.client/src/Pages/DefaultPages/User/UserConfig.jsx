/* eslint-disable no-unreachable */
import dayjs from 'dayjs';
//import utc from 'dayjs/plugin/utc';
//import timezone from 'dayjs/plugin/timezone';
//import 'dayjs/locale/en';
import {
    formatPhoneNumber,
    formatPhoneNumberIntl,
    isValidPhoneNumber
} from 'react-phone-number-input';
import { GetAction, PostAction } from '../../../Services/ApiService';
import UserForm from './UserForm';
import UserFilter from './UserFilter';
import Tooltip from '@mui/material/Tooltip';
import StatusChip from '../../../Components/ui/StatusChip';
import { PersonCell, DateCell, dateSortValue } from '../../../Components/ui/cells';
import { CircleCheck as LuCircleCheck, CircleX as LuCircleX, House as LuHouse, LockOpen as LuLockOpen, LogOut as LuLogOut, Users as LuUsers, Wallet as LuWallet } from 'lucide-react';
import { formatDateTime } from '../../../Components/ui/cells';

//dayjs.extend(utc);
//dayjs.extend(timezone);
//dayjs.locale(navigator.language || 'en');

// Compact verification state: a check / cross per channel, details in the tooltip.
const VerifyMark = ({ ok, label, t }) => (
    <Tooltip title={`${label}: ${ok ? t('VERIFIED') : t('NOT_VERIFIED')}`}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, color: ok ? 'var(--app-text-2)' : 'var(--app-text-faint)' }}>
            {ok
                ? <LuCircleCheck style={{ fontSize: 15, color: 'var(--tone-good)' }} />
                : <LuCircleX style={{ fontSize: 15, color: 'var(--app-text-faint)' }} />}
            {label}
        </span>
    </Tooltip>
);

const VerificationColumn = ({ row, t }) => (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', whiteSpace: 'nowrap' }}>
        <VerifyMark ok={row.emailConfirmed} label={t('EMAIL')} t={t} />
        <VerifyMark ok={row.phoneNumberConfirmed} label={t('PHONE', 'Phone')} t={t} />
    </div>
);

export const UserConfig = {
    resourceName: 'User',
    icon: <LuUsers />,
    displayName: (row) => row.fullName || row.email || row.userName,
    searchKey: 'fullName',
    searchPlaceholder: 'SEARCH_USERS',
    filterFormat: { roles: (v) => (Array.isArray(v) ? v.map(r => r?.name || r).join(', ') : String(v)) },
    rowActions: {
        extra: (row, { t, reload }) => [
            ...(row.lockedUntil ? [{
                label: t('UNLOCK_ACCOUNT', 'Unlock'), icon: <LuLockOpen />,
                onClick: async () => { await PostAction('/api/Account/Unlock', { id: row.id }); reload?.(); },
            }] : []),
            {
                // ends every browser / app session of this user at once (e.g. lost phone, staff leaving)
                label: t('SIGN_OUT_EVERYWHERE', 'Sign out everywhere'), icon: <LuLogOut />,
                onClick: async () => { await PostAction('/api/Auth/Users/RevokeAll', { id: row.id }); reload?.(); },
            },
            { label: t('ADDRESS'), icon: <LuHouse />, to: `/userAddress/${row.id}` },
            { label: t('RECEIVABLES'), icon: <LuWallet />, to: `/receivables/${row.id}` },
        ],
    },
    initialForm: {
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        confirmPassword: '',
        phoneNumber: '',
        countryId: null,
        roles: [],
        dateOfBirth: null
    },
    initialFilter: {
        fullName: '',
        email: '',
        phoneNumber: '',
        countryId: null,
        roles: [],
        dateOfBirth: null
    },
    apiEndpoints: {
        getPaged: '/api/Account/GetPaged',
        create: '/api/Account/Add',
        update: '/api/Account/Update',
        delete: '/api/Account/Delete',
        restore: '/api/Account/Restore',
        enableDisable: '/api/Account/EnableDisable',
        base: '/api/Account'
    },
    getFormData: async () => {
        const response = await GetAction('/api/Account/GetFormData');
        return {
            countries: response.countries,
            roles: response.roles
        };
    },
    columns: (t) => [
        {
            id: 'fullName',
            label: t('FULL_NAME'),
            render: (row) => <PersonCell name={row.fullName} sub={row.email || row.userName} seed={row.id} />,
            sortValue: (row) => row.fullName,
            exportValue: (row) => row.fullName,
            minWidth: 220
        },
        { id: 'userName', label: t('USERNAME'), defaultHidden: true },
        { id: 'phoneNumberWithCode', label: t('PHONE_NUMBER'), minWidth: 140 },
        {
            id: 'roles',
            label: t('ROLES'),
            render: (row) => (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {(row.roles || []).map(r => <StatusChip key={r} label={r} dot={false} color={r === 'SuperUser' ? 'secondary' : r === 'Admin' ? 'info' : 'default'} />)}
                </div>
            ),
            sortValue: (row) => (row.roles || []).join(','),
            exportValue: (row) => (row.roles || []).join(', '),
            minWidth: 140
        },
        {
            id: 'verification',
            label: t('VERIFICATION'),
            render: (row) => (
                <VerificationColumn row={row} t={t} />
            ),
            minWidth: 180
        },
        {
            id: 'lock',
            label: t('SIGN_IN_STATUS', 'Sign-in'),
            render: (row) => row.lockedUntil
                ? (
                    <Tooltip title={t('LOCKED_HINT', 'Locked after too many failed sign-ins. It unlocks by itself, after a password reset, or with Unlock.')}>
                        <span><StatusChip label={t('LOCKED_UNTIL', 'Locked until {{time}}', { time: formatDateTime(row.lockedUntil) })} color="error" /></span>
                    </Tooltip>
                )
                : <StatusChip label={t('SIGN_IN_OK', 'OK')} color="success" />,
            sortValue: (row) => (row.lockedUntil ? 1 : 0),
            exportValue: (row) => row.lockedUntil || '',
            minWidth: 150,
        },
        { id: 'createdDate', label: t('DATE_CREATED'), render: (row) => <DateCell value={row.createdDate} />, sortValue: (row) => dateSortValue(row.createdDate), exportValue: (row) => row.createdDate, minWidth: 160 },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 240
        }
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;

        if (!formData.firstName)
            errors.firstName = t('ERR_FIRST_NAME_REQUIRED');

        if (!formData.lastName)
            errors.lastName = t('ERR_LAST_NAME_REQUIRED');

        if (!formData.email)
            errors.email = t('ERR_EMAIL_REQUIRED');
        else if (!/\S+@\S+\.\S+/.test(formData.email))
            errors.email = t('ERR_EMAIL_INVALID');

        if (!formData.dateOfBirth)
            errors.dateOfBirth = t('ERR_DOB_REQUIRED');
        else if (dayjs().diff(formData.dateOfBirth, 'year') < 18)
            errors.dateOfBirth = t('ERR_DOB_18');

        if (!formData.countryId)
            errors.country = t('ERR_COUNTRY_REQUIRED');

        if (!formData.phoneNumber)
            errors.phoneNumber = t('ERR_PHONE_REQUIRED');
        else if (!isValidPhoneNumber(formData.phoneNumber))
            errors.phoneNumber = t('ERR_PHONE_INVALID');

        if (!formData.id && !formData.password)
            errors.password = t('ERR_PASSWORD_REQUIRED');
        else if (!formData.id && !passwordRegex.test(formData.password))
            errors.password = t('ERR_PASSWORD_COMPLEXITY');

        if (!formData.id && !formData.confirmPassword)
            errors.confirmPassword = t('ERR_CONFIRM_PASSWORD_REQUIRED');
        else if (!formData.id && formData.confirmPassword !== formData.password)
            errors.confirmPassword = t('ERR_CONFIRM_PASSWORD_NOT_MATCH');

        if (!formData.roles?.length)
            errors.roles = t('ERR_ROLE_REQUIRED');

        return errors;
    },
    transformSubmitData: (formData) => ({
        ...formData,
        dateOfBirth: formData.dateOfBirth?.format('YYYY-MM-DD'),
        phoneNumberCode: formData.phoneNumberCode,
        phoneNumber: formatPhoneNumber(formData.phoneNumber),
        phoneNumberWithCode: formatPhoneNumberIntl(formData.phoneNumber),
        countryId: formData.countryId
    }),
    transformEditData: (user, auxData) => {
        const { countries, roles } = auxData;
        const country = countries.find(c => c.id === user.countryId);

        return {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            userName: user.userName,
            email: user.email,
            password: '',
            confirmPassword: '',
            dateOfBirth: user.dateOfBirth ? dayjs(user.dateOfBirth) : null,
            countryId: user.countryId,
            phoneNumber: user.phoneNumberWithCode,
            countryCode: user.countryCode,
            phoneNumberCode: user.phoneNumberCode,
            emailConfirmed: user.emailConfirmed,
            phoneNumberConfirmed: user.phoneNumberConfirmed,
            roles: user.roles ?? [],
            selectedRolesObjects: roles.filter(r => user.roles.includes(r.name)),
            selectedCountryObject: country,
            selectedCountry: country?.id ?? ''
        };
    },
    getPagedPayload: (filterData, pageNumber, pageSize) => {
        const payload = {
            pageNumber,
            pageSize,
            fullName: filterData.fullName,
            email: filterData.email,
            phoneNumber: filterData.phoneNumber,
            countryId: filterData.countryId,
            roles: filterData.roles
        };
        if (filterData.dateOfBirth) {
            payload.dateOfBirth = dayjs(filterData.dateOfBirth).format('YYYY-MM-DD');
        }

        return payload;
    },
    formStructure: UserForm,
    filterStructure: UserFilter,
};