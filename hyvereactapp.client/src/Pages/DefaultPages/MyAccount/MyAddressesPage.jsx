import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Button, IconButton, Skeleton, Tooltip } from '@mui/material';
import { MapPin as LuMapPin, Pencil as LuPencil, Phone as LuPhone, Plus as LuPlus, Star as LuStar, Trash2 as LuTrash2, User as LuUser } from 'lucide-react';
import PageHeader from '../../../Components/ui/PageHeader';
import EmptyState from '../../../Components/ui/EmptyState';
import FormDialog from '../../../Components/FormDialog';
import AddressForm from '../../../Components/AddressForm';
import { PostAction } from '../../../Services/ApiService';
import { useSnackbar } from '../../../Components/SnackbarProvider';
import { useConfirm } from '../../../Components/ConfirmDialog';
import { useUser } from '../../../Context/UserContext';
import { UserAddressConfig } from '../UserAddress/UserAddressConfig';
import './MyAddressesPage.css';

/*
  My addresses (customers): the addresses saved on their account.
  Add, edit, remove, choose the default.
  Same form and checks as everywhere else (AddressForm + UserAddressConfig); the server only
  ever touches the signed-in customer's own addresses (/api/MyAccount/*MyAddress*).
*/
export default function MyAddressesPage() {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const confirm = useConfirm();
    const { user } = useUser();
    const userId = user?.id;
    const config = useMemo(() => (userId ? UserAddressConfig(userId) : null), [userId]);

    const [items, setItems] = useState(null); // null = loading
    const [aux, setAux] = useState(null);
    // the add / edit dialog: { open, id, data, errors, snapshot, touched }
    const [form, setForm] = useState({ open: false, id: null, data: null, errors: {}, snapshot: '', touched: false });

    const fetchAddresses = () => PostAction('/api/MyAccount/GetMyAddresses', {})
        .then(res => (res?.success && Array.isArray(res.data) ? res.data : []));
    const load = useCallback(() => fetchAddresses().then(setItems), []);
    useEffect(() => {
        let alive = true;
        fetchAddresses().then(list => { if (alive) setItems(list); });
        return () => { alive = false; };
    }, []);

    const ensureAux = async () => {
        if (aux || !config) return aux;
        const a = await config.getFormData();
        setAux(a);
        return a;
    };

    const openForm = async (item) => {
        const a = await ensureAux();
        if (!a || !config) return;
        const data = item ? { ...config.transformEditData(item, a), postalCode: item.postalCode || '' } : { ...config.initialForm, isDefault: !items?.length };
        setForm({ open: true, id: item?.id ?? null, data, errors: {}, snapshot: JSON.stringify(data), touched: false });
    };
    const closeForm = () => setForm(f => ({ ...f, open: false }));
    // changes the form makes by itself (one country filled in…) don't count as "unsaved" until the person types
    const setFormData = (data) => setForm(f => ({ ...f, data, ...(f.touched ? null : { snapshot: JSON.stringify(data) }) }));
    const markTouched = () => setForm(f => (f.touched ? f : { ...f, touched: true }));
    const dirty = form.open && JSON.stringify(form.data) !== form.snapshot;

    const save = async () => {
        const errors = config.validateForm(form.data, aux, t);
        if (Object.keys(errors).length) {
            setForm(f => ({ ...f, errors }));
            showMessage(t('FIX_FORM_ERRORS', 'Please fix the highlighted fields.'), 'warning');
            return;
        }
        const payload = { ...config.transformSubmitData(form.data), ...(form.id ? { id: form.id } : null) };
        const res = await PostAction(form.id ? '/api/MyAccount/UpdateMyAddress' : '/api/MyAccount/AddMyAddress', payload);
        if (!res.success) {
            setForm(f => ({ ...f, errors: { ...(res.fieldErrors || {}), message: res.fieldErrors ? undefined : res.error } }));
            showMessage(res.error, res.fieldErrors ? 'warning' : 'error');
            return;
        }
        showMessage(t('ADDRESS_SAVED', 'Address saved.'), 'success');
        closeForm();
        load();
    };

    const setDefault = async (item) => {
        const res = await PostAction('/api/MyAccount/SetDefaultAddress', { id: item.id });
        if (!res.success) { showMessage(res.error, 'error'); return; }
        showMessage(t('DEFAULT_ADDRESS_SET', '“{{name}}” is now your default address.', { name: item.addressTitle }), 'success');
        load();
    };

    const remove = async (item) => {
        const ok = await confirm({
            title: t('DELETE_ADDRESS_TITLE', 'Remove this address?'),
            message: t('DELETE_ADDRESS_DESC', 'This address will be removed from your account.'),
            details: item.addressTitle,
            variant: 'danger',
            confirmText: t('DELETE', 'Delete'),
        });
        if (!ok) return;
        const res = await PostAction('/api/MyAccount/DeleteMyAddress', { id: item.id });
        if (!res.success) { showMessage(res.error, 'error'); return; }
        showMessage(t('ADDRESS_DELETED', 'Address removed.'), 'success');
        load();
    };

    const addButton = (
        <Button variant="contained" startIcon={<LuPlus />} onClick={() => openForm(null)}>
            {t('ADD_ADDRESS', 'Add address')}
        </Button>
    );

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100, mx: 'auto' }}>
            <PageHeader
                title={t('MY_ADDRESSES', 'My addresses')}
                subtitle={t('MY_ADDRESSES_SUBTITLE', 'The addresses saved on your account. The default one is used first.')}
                icon={<LuMapPin />}
                count={items?.length || undefined}
                actions={items?.length ? addButton : undefined}
            />

            {items === null ? (
                <div className="addr-grid">
                    {[0, 1, 2].map(i => <Skeleton key={i} variant="rounded" height={168} />)}
                </div>
            ) : items.length === 0 ? (
                <Box className="ui-card" sx={{ py: 2 }}>
                    <EmptyState
                        icon={<LuMapPin />}
                        title={t('NO_ADDRESSES_TITLE', 'No addresses yet')}
                        description={t('NO_ADDRESSES_DESC', 'Add an address to your account. You can add more than one, e.g. home and work.')}
                        action={addButton}
                    />
                </Box>
            ) : (
                <div className="addr-grid">
                    {items.map(item => (
                        <article key={item.id} className={`addr-card${item.isDefault ? ' is-default' : ''}`}>
                            <header className="addr-card-head">
                                <span className="addr-card-icon"><LuMapPin /></span>
                                <h3 className="addr-card-title" title={item.addressTitle}>{item.addressTitle}</h3>
                                {item.isDefault && <span className="addr-badge"><LuStar />{t('DEFAULT', 'Default')}</span>}
                            </header>
                            <div className="addr-card-body">
                                {item.formattedAddress && <p className="addr-line">{item.formattedAddress}</p>}
                                {item.fullName && <p className="addr-meta"><LuUser />{item.fullName}</p>}
                                {item.phoneNumberWithCode && <p className="addr-meta"><LuPhone /><span className="ltr">{item.phoneNumberWithCode}</span></p>}
                            </div>
                            <footer className="addr-card-foot">
                                {!item.isDefault ? (
                                    <Button size="small" variant="text" startIcon={<LuStar />} onClick={() => setDefault(item)}>
                                        {t('SET_AS_DEFAULT', 'Set as default')}
                                    </Button>
                                ) : <span />}
                                <span className="addr-card-actions">
                                    <Tooltip title={t('EDIT', 'Edit')}>
                                        <IconButton size="small" aria-label={t('EDIT', 'Edit')} onClick={() => openForm(item)}><LuPencil /></IconButton>
                                    </Tooltip>
                                    <Tooltip title={t('DELETE', 'Delete')}>
                                        <IconButton size="small" className="addr-delete" aria-label={t('DELETE', 'Delete')} onClick={() => remove(item)}><LuTrash2 /></IconButton>
                                    </Tooltip>
                                </span>
                            </footer>
                        </article>
                    ))}
                </div>
            )}

            <FormDialog
                open={form.open}
                title={t('ADDRESS', 'Address')}
                onClose={closeForm}
                onSubmit={save}
                isEdit={!!form.id}
                errors={form.errors}
                dirty={dirty}
                icon={<LuMapPin />}
            >
                <div style={{ display: 'contents' }} onKeyDownCapture={markTouched} onInputCapture={markTouched} onMouseDownCapture={markTouched} onPasteCapture={markTouched}>
                    {form.open && form.data && aux && (
                        <AddressForm formData={form.data} setFormData={setFormData} errors={form.errors} auxData={aux} />
                    )}
                </div>
            </FormDialog>
        </Box>
    );
}
