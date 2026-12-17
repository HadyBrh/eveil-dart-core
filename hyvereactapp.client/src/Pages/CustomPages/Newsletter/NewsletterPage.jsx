import { Button, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import HyvePage from '../../HyvePage';
import { PostAction } from '../../../Services/ApiService';

/*
  Dashboard → Store → Newsletter
  E-mails people left in the footer's "Join our journey" box. Read-only list:
  search, delete, or copy everything to paste into Brevo / Mailchimp.
*/

const NewsletterFilter = ({ filterData, setFilterData, onApply, onClear, onClose }) => {
    const { t } = useTranslation();
    return (
        <div className="row mb-3">
            <div className="mt-3 col-12">
                <TextField fullWidth label={t('EMAIL')} value={filterData.search}
                    onChange={(e) => setFilterData({ ...filterData, search: e.target.value })} />
            </div>
            <div className="mt-4 col-12 d-flex justify-content-end gap-2">
                <Button variant="contained" fullWidth color="error" onClick={() => { onClear(); onClose(); }}>{t('CLEAR')}</Button>
                <Button variant="contained" fullWidth onClick={() => { onApply(); onClose(); }}>{t('APPLY')}</Button>
            </div>
        </div>
    );
};

// Copies every e-mail (all pages), one per line.
async function copyAll() {
    const res = await PostAction('/api/NewsletterSubscriber/GetPaged', { pageNumber: 1, pageSize: 100000, search: '' }, { busy: false });
    if (!res.success) return alert(res.error);
    const items = res.data.items || [];
    await navigator.clipboard.writeText(items.map((x) => x.email).join('\n'));
    alert(`${items.length} e-mails copied.`);
}

const NewsletterConfig = {
    resourceName: 'NewsletterSubscriber',
    title: 'NEWSLETTER',
    hideAdd: true,
    rowActions: { edit: false, toggle: false, delete: true, restore: false },
    displayName: (row) => row.email,
    initialForm: {},
    initialFilter: { search: '' },
    apiEndpoints: {
        getPaged: '/api/NewsletterSubscriber/GetPaged',
        delete: '/api/NewsletterSubscriber/Delete',
        base: '/api/NewsletterSubscriber',
    },
    headerActions: () => (
        <Button variant="outlined" onClick={copyAll}>Copy all e-mails</Button>
    ),
    columns: (t) => [
        { id: 'email', label: t('EMAIL') },
        { id: 'dateCreated', label: t('DATE') },
        { id: 'actions', label: t('ACTIONS'), minWidth: 120 },
    ],
    getPagedPayload: (filterData, pageNumber, pageSize) => ({ pageNumber, pageSize, search: filterData.search }),
    formStructure: () => null,
    filterStructure: NewsletterFilter,
};

const NewsletterPage = () => <HyvePage config={NewsletterConfig} />;

export default NewsletterPage;
