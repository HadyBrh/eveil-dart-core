import { Button, MenuItem, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, Clock, Eye, Star } from 'lucide-react';
import HyvePage from '../../HyvePage';
import StatusChip from '../../../Components/ui/StatusChip';
import { PostAction } from '../../../Services/ApiService';

/*
  Dashboard → Store → Reviews
  What customers wrote on product pages. New reviews arrive hidden: switch "Shown" on to
  publish one, off to hide it again. Delete removes it (and its photo) for good.
*/

const small = (url) => (url && /\.webp$/.test(url) ? url.replace(/\.webp$/, '-sm.webp') : url);

const StarsText = ({ value }) => (
    <span style={{ color: '#b7791f', whiteSpace: 'nowrap', letterSpacing: 1 }} aria-label={`${value} / 5`}>
        {'★'.repeat(value)}<span style={{ opacity: 0.25 }}>{'★'.repeat(5 - value)}</span>
    </span>
);

const ReviewFilter = ({ filterData, setFilterData, onApply, onClear, onClose }) => {
    const { t } = useTranslation();
    const set = (k) => (e) => setFilterData({ ...filterData, [k]: e.target.value });
    return (
        <div className="row mb-3">
            <div className="mt-3 col-12">
                <TextField fullWidth label={t('SEARCH')} value={filterData.search} onChange={set('search')} helperText="Name, text or product" />
            </div>
            <div className="mt-3 col-12">
                <TextField select fullWidth label={t('STATUS')} value={filterData.status} onChange={set('status')}>
                    <MenuItem value="">{t('ALL', 'All')}</MenuItem>
                    <MenuItem value="waiting">Waiting for approval</MenuItem>
                    <MenuItem value="shown">Shown on the shop</MenuItem>
                </TextField>
            </div>
            <div className="mt-3 col-12">
                <TextField select fullWidth label="Stars" value={filterData.rating} onChange={set('rating')}>
                    <MenuItem value="">{t('ALL', 'All')}</MenuItem>
                    {[5, 4, 3, 2, 1].map((n) => <MenuItem key={n} value={n}><StarsText value={n} /></MenuItem>)}
                </TextField>
            </div>
            <div className="mt-4 col-12 d-flex justify-content-end gap-2">
                <Button variant="contained" fullWidth color="error" onClick={() => { onClear(); onClose(); }}>{t('CLEAR')}</Button>
                <Button variant="contained" fullWidth onClick={() => { onApply(); onClose(); }}>{t('APPLY')}</Button>
            </div>
        </div>
    );
};

const count = async (status) => {
    const res = await PostAction('/api/ProductReview/GetPaged', { pageNumber: 1, pageSize: 1, status }, { busy: false });
    return res.success ? res.data.totalCount : 0;
};

const ReviewConfig = {
    resourceName: 'ProductReview',
    title: 'REVIEWS',
    hideAdd: true,
    rowActions: { edit: false, toggle: true, delete: true, restore: false },
    displayName: (row) => `${row.name} — ${row.productName}`,
    initialForm: {},
    initialFilter: { search: '', status: '', rating: '' },
    apiEndpoints: {
        getPaged: '/api/ProductReview/GetPaged',
        delete: '/api/ProductReview/Delete',
        enableDisable: '/api/ProductReview/EnableDisable',
        base: '/api/ProductReview',
    },
    statsCards: async () => {
        const [waiting, shown] = await Promise.all([count('waiting'), count('shown')]);
        return [
            { key: 'waiting', label: 'Waiting for approval', value: waiting, icon: <Clock size={18} />, color: 'warning', filter: () => ({ status: 'waiting' }) },
            { key: 'shown', label: 'Shown on the shop', value: shown, icon: <Eye size={18} />, color: 'success', filter: () => ({ status: 'shown' }) },
        ];
    },
    columns: (t) => [
        {
            id: 'photoUrl', label: '', minWidth: 64,
            render: (row) => (row.photoUrl
                ? <a href={row.photoUrl} target="_blank" rel="noopener noreferrer"><img src={small(row.photoUrl)} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }} /></a>
                : <span style={{ display: 'inline-flex', width: 48, height: 48, borderRadius: 6, background: 'rgba(0,0,0,.04)', alignItems: 'center', justifyContent: 'center' }}><Star size={16} opacity={0.3} /></span>),
        },
        {
            id: 'productName', label: t('PRODUCT', 'Product'),
            render: (row) => <a href={`/products/${row.productSlug}#reviews`} target="_blank" rel="noopener noreferrer">{row.productName}</a>,
        },
        {
            id: 'name', label: t('NAME'),
            render: (row) => (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {row.name}
                    {row.verifiedBuyer && <BadgeCheck size={15} color="#2e7d32" aria-label="Verified buyer" />}
                </span>
            ),
        },
        { id: 'rating', label: 'Stars', render: (row) => <StarsText value={row.rating} /> },
        {
            id: 'text', label: 'Review', minWidth: 280,
            render: (row) => <span style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'pre-line' }} title={row.text}>{row.text}</span>,
        },
        { id: 'status', label: t('STATUS'), render: (row) => <StatusChip label={row.isDisabled ? 'Waiting' : 'Shown'} color={row.isDisabled ? 'warning' : 'success'} /> },
        { id: 'dateCreated', label: t('DATE') },
        { id: 'actions', label: 'Shown / delete', minWidth: 130 },
    ],
    getPagedPayload: (f, pageNumber, pageSize) => ({
        pageNumber, pageSize, search: f.search, status: f.status || null, rating: f.rating === '' ? null : Number(f.rating),
    }),
    formStructure: () => null,
    filterStructure: ReviewFilter,
};

const ReviewPage = () => <HyvePage config={ReviewConfig} />;

export default ReviewPage;
