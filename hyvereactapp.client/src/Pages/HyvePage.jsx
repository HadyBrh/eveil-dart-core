/* eslint-disable react-hooks/exhaustive-deps */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Button, Drawer as MuiDrawer, IconButton, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { PostAction, GetPaged } from '../Services/ApiService';
import { useSnackbar } from '../Components/SnackbarProvider';
import FormDialog from '../Components/FormDialog';
import ConfirmDialog, { useConfirm } from '../Components/ConfirmDialog';
import DataTable from '../Components/ui/DataTable';
import RowActions from '../Components/ui/RowActions';
import StatCard from '../Components/ui/StatCard';
import i18n from '../i18n/i18n';
import { useUser } from '../Context/UserContext';
import { ListFilter as LuListFilter, Plus as LuPlus, ToggleLeft as LuToggleLeft, ToggleRight as LuToggleRight, Trash2 as LuTrash2, X as LuX } from 'lucide-react';

/*
  HyvePage — config-driven list page (search, filters, table, CRUD dialogs).

  Config (all optional except resourceName/columns/apiEndpoints):
    resourceName, title (i18n key), subtitle, icon
    columns(t) / columns        → DataTable columns; an `actions` column with no
                                  render gets the standard RowActions (see rowActions)
    rowActions                  → { toggle, edit, delete, restore, view, viewTo(row), extra(row, ctx) }
    rowLink(row)                → clicking a row navigates there
    displayName(row)            → name shown in confirmations
    statsCards(ctx)             → async () => [{ key, label, value, color, icon, filter }]
                                  KPI tiles above the table; tiles with `filter` act as quick filters
                                  (loaded together with the table; filter(auxData) runs on click)
    selectable (default: true when a delete/enableDisable endpoint exists)
    formStructure, filterStructure, initialForm, initialFilter, getFormData,
    validateForm, transformSubmitData, transformEditData, getPagedPayload,
    hideAdd, hideFilter, headerActions({ t, navigate, reload }), formMaxWidth
*/

const DEFAULT_ROW_ACTIONS = { toggle: true, edit: true, delete: true, restore: true };

const pluralKey = (key) => {
    const candidates = [`${key}S`, key.endsWith('Y') ? `${key.slice(0, -1)}IES` : null, `${key}ES`].filter(Boolean);
    return candidates.find(k => i18n.exists(k)) || key;
};

const humanize = (key) => key.replace(/Id$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
const toKey = (key) => key.replace(/Id$/, '').replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase();

const defaultName = (row) =>
    row?.name || row?.title || row?.fullName || row?.code || row?.number
    || row?.email || row?.code || row?.key || (row?.id != null ? `#${row.id}` : '');

// Best-effort readable value for a filter chip (objects, ids found in auxData, dates…).
const describeValue = (value, key, auxData) => {
    if (value == null || value === '') return '';
    if (typeof value === 'object') {
        if (typeof value.format === 'function') return value.format('YYYY-MM-DD');
        return value.name || value.label || value.description || value.title || value.value || value.id || '';
    }
    if (/Id$/.test(key) && auxData) {
        for (const list of Object.values(auxData)) {
            if (Array.isArray(list)) {
                const hit = list.find(x => x && x.id === value);
                if (hit) return hit.name || hit.title || hit.label || String(value);
            }
        }
    }
    if (typeof value === 'boolean') return value ? i18n.t('YES', 'Yes') : i18n.t('NO', 'No');
    return String(value);
};

const isEmptyFilterValue = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

const HyvePage = React.forwardRef((props, ref) => {
    const { user } = useUser();
    const config = props.config;
    const {
        resourceName, columns, formStructure, filterStructure, apiEndpoints,
        initialForm, initialFilter = {}, getFormData, validateForm, transformSubmitData,
        transformEditData, getPagedPayload, hideAdd, hideFilter, headerActions,
        rowActions, rowLink, displayName = defaultName, statsCards, title, icon,
    } = config;

    const { showMessage } = useSnackbar();
    const confirm = useConfirm();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();

    const resourceKey = resourceName.toUpperCase().replace(/ /g, '_');
    const pageTitle = title ? t(title) : t(pluralKey(resourceKey));
    const storageKey = resourceKey.toLowerCase();

    // ------------------------------------------------------------------ state
    const [rows, setRows] = useState([]);
    const [totalCount, setTotalCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(() => {
        try { return Number(localStorage.getItem(`dt:${storageKey}:rpp`)) || 10; } catch { return 10; }
    });

    // Deep links like /users?status=Active pre-apply a filter (keys must exist in initialFilter).
    // Object-valued filters (Autocomplete options) are rebuilt as { id, name }.
    const filterFromUrl = useMemo(() => {
        const params = new URLSearchParams(location.search);
        const out = { ...initialFilter };
        params.forEach((value, key) => {
            if (!Object.prototype.hasOwnProperty.call(initialFilter, key)) return;
            out[key] = config.filterFromQuery?.[key]
                ? config.filterFromQuery[key](value)
                : initialFilter[key] === null ? { id: value, name: value } : value;
        });
        return out;
    }, []);

    const [filterData, setFilterData] = useState(filterFromUrl);   // draft (edited in the drawer)
    const [applied, setApplied] = useState(filterFromUrl);         // what the table is showing
    const [drawerOpen, setDrawerOpen] = useState(false);

    const [form, setForm] = useState({ open: false, editId: null, data: initialForm, errors: {}, snapshot: '' });
    const [auxData, setAuxData] = useState({});
    const [pending, setPending] = useState(null); // { kind: 'delete'|'restore'|'toggle', row }
    const [stats, setStats] = useState(null);
    const [activeStat, setActiveStat] = useState(null);

    const reqId = useRef(0);

    // ------------------------------------------------------------------ data
    const fetchData = useCallback(async (opts = {}) => {
        const filter = opts.filter ?? applied;
        const pg = opts.page ?? page;
        const size = opts.rowsPerPage ?? rowsPerPage;
        const id = ++reqId.current;
        setLoading(true);
        try {
            const payload = getPagedPayload
                ? getPagedPayload(filter, pg + 1, size)
                : { pageNumber: pg + 1, pageSize: size };
            const response = await GetPaged(apiEndpoints.getPaged, payload);
            if (id !== reqId.current) return; // a newer request won
            setRows(response?.items || []);
            setTotalCount(response?.totalCount || 0);
        } finally {
            if (id === reqId.current) setLoading(false);
        }
    }, [applied, page, rowsPerPage]);

    const loadStats = useCallback(async () => {
        if (!statsCards) return;
        try { setStats(await statsCards({ t, auxData })); } catch { /* stats are best-effort */ }
    }, [auxData, t]);

    const reload = useCallback(async () => {
        await Promise.all([fetchData(), loadStats()]);
    }, [fetchData, loadStats]);

    React.useImperativeHandle(ref, () => ({ reload }));

    useEffect(() => { fetchData(); }, [applied, page, rowsPerPage]);

    const loadAuxData = async () => {
        if (!getFormData) return;
        setAuxData((await getFormData()) || {});
    };
    useEffect(() => { loadAuxData(); }, []);
    // The KPI tiles load at the same time as the table and the form data (not after them):
    // they only count rows; their quick-filters read the form data when a tile is clicked.
    useEffect(() => { loadStats(); }, []);
    // Language switch: the layout re-opens the page (SidebarLayout keys it by language),
    // so the table, form data and tiles reload in the new language from the effects above.

    useEffect(() => {
        try { localStorage.setItem(`dt:${storageKey}:rpp`, String(rowsPerPage)); } catch { /* ignore */ }
    }, [rowsPerPage]);

    // ------------------------------------------------------------------ filters
    const applyFilter = (next) => {
        setFilterData(next);
        setApplied(next);
        setPage(0);
    };

    // The toolbar search box drives `config.searchKey` (default "search") when the filter has it.
    const searchKey = config.searchKey || 'search';
    const hasSearch = Object.prototype.hasOwnProperty.call(initialFilter, searchKey);
    const searchValue = hasSearch ? (applied[searchKey] || '') : '';

    const activeFilters = useMemo(() => Object.keys(applied)
        .filter(k => k !== searchKey && !isEmptyFilterValue(applied[k])
            && JSON.stringify(applied[k]) !== JSON.stringify(initialFilter[k]))
        .map(k => {
            const labelKey = toKey(k);
            const label = i18n.exists(labelKey) ? t(labelKey) : humanize(k);
            const fmt = config.filterFormat?.[k];
            return {
                key: k,
                label: `${label}: ${fmt ? fmt(applied[k], t, auxData) : describeValue(applied[k], k, auxData)}`,
                onRemove: () => { applyFilter({ ...applied, [k]: initialFilter[k] }); setActiveStat(null); },
            };
        }), [applied, auxData, t]);

    const clearFilters = () => { applyFilter(initialFilter); setActiveStat(null); };

    // ------------------------------------------------------------------ form
    const openForm = (row) => {
        const data = row ? (transformEditData ? transformEditData(row, auxData) : row) : initialForm;
        setForm({ open: true, editId: row?.id ?? null, data, errors: {}, snapshot: JSON.stringify(data), touched: false });
    };
    const closeForm = () => setForm({ open: false, editId: null, data: initialForm, errors: {}, snapshot: '', touched: false });
    // Until the person types or clicks in the form, changes the form makes by itself (a list with one
    // option filled in, details loaded on open) are the new starting point → closing asks nothing.
    const markTouched = () => setForm(f => (f.touched ? f : { ...f, touched: true }));
    const setFormData = (data) => setForm(f => ({ ...f, data, ...(f.touched ? null : { snapshot: JSON.stringify(data) }) }));

    const handleSubmit = async () => {
        const errors = validateForm ? validateForm(form.data, auxData, t) : {};
        if (Object.keys(errors).length > 0) {
            setForm(f => ({ ...f, errors }));
            showMessage(t('FIX_FORM_ERRORS', 'Please fix the highlighted fields.'), 'warning');
            return;
        }
        const submitData = transformSubmitData ? transformSubmitData(form.data) : form.data;
        const result = await PostAction(form.editId ? apiEndpoints.update : apiEndpoints.create, submitData);
        if (!result.success) {
            const msg = result.error?.message || result.error || t('UNKNOWN_ERROR', 'An unknown error occurred');
            // The server checked the whole form → every problem under its own input at once.
            // Problems for fields this form doesn't show go in the message box at the top.
            const fieldErrors = result.fieldErrors;
            if (fieldErrors) {
                const aliases = config.serverErrorFields || {};
                const errors = {};
                const unplaced = [];
                for (const [k, v] of Object.entries(fieldErrors)) {
                    const key = aliases[k] || k;
                    if (Object.prototype.hasOwnProperty.call(form.data, key)) errors[key] = v; else unplaced.push(v);
                }
                if (unplaced.length) errors.message = unplaced.join(' ');
                setForm(f => ({ ...f, errors }));
                showMessage(msg, 'warning');
                return;
            }
            setForm(f => ({ ...f, errors: { message: typeof msg === 'string' ? msg : JSON.stringify(msg) } }));
            showMessage(msg, 'error');
            return;
        }
        showMessage(t('SAVED_SUCCESS', { resource: t(resourceKey) }), 'success');
        closeForm();
        reload();
    };

    const dirty = form.open && JSON.stringify(form.data) !== form.snapshot;

    // ------------------------------------------------------------------ row mutations
    const runRowAction = async () => {
        if (!pending) return;
        const { kind, row } = pending;
        const endpoint = kind === 'delete' ? apiEndpoints.delete : kind === 'restore' ? apiEndpoints.restore : apiEndpoints.enableDisable;
        const result = await PostAction(endpoint, { id: row.id });
        setPending(null);
        if (!result.success) return showMessage(result.error, 'error');
        const key = kind === 'delete' ? 'DELETE_SUCCESS'
            : kind === 'restore' ? 'RESTORE_SUCCESS'
                : row.isDisabled ? 'ENABLED_SUCCESS' : 'DISABLED_SUCCESS';
        showMessage(t(key, { resource: t(resourceKey) }), 'success');
        reload();
    };

    const bulkRun = async (selectedRows, kind, clear) => {
        const names = selectedRows.map(r => displayName(r));
        const titles = {
            delete: t('BULK_DELETE_TITLE', 'Delete {{count}} records?', { count: selectedRows.length }),
            enable: t('BULK_ENABLE_TITLE', 'Enable {{count}} records?', { count: selectedRows.length }),
            disable: t('BULK_DISABLE_TITLE', 'Disable {{count}} records?', { count: selectedRows.length }),
        };
        const ok = await confirm({
            title: titles[kind],
            message: kind === 'delete' ? t('BULK_DELETE_DESC', 'The selected records will be deleted.') : undefined,
            details: names,
            variant: kind === 'delete' ? 'danger' : kind === 'enable' ? 'success' : 'warning',
            confirmText: kind === 'delete' ? t('DELETE', 'Delete') : kind === 'enable' ? t('ENABLE', 'Enable') : t('DISABLE', 'Disable'),
        });
        if (!ok) return;

        // enableDisable is a toggle, so only send rows that actually need to change.
        const targets = kind === 'enable' ? selectedRows.filter(r => r.isDisabled)
            : kind === 'disable' ? selectedRows.filter(r => !r.isDisabled)
                : selectedRows;
        const endpoint = kind === 'delete' ? apiEndpoints.delete : apiEndpoints.enableDisable;
        setLoading(true);
        const results = await Promise.all(targets.map(r => PostAction(endpoint, { id: r.id })));
        const failed = results.filter(r => !r.success).length;
        const done = results.length - failed;
        clear();
        if (failed) {
            showMessage(t('BULK_RESULT_PARTIAL', '{{done}} done · {{failed}} failed', { done, failed }), 'warning');
        } else {
            showMessage(t('BULK_RESULT_OK', '{{count}} records updated', { count: done }), 'success');
        }
        reload();
    };

    // ------------------------------------------------------------------ columns
    const resolvedColumns = typeof columns === 'function' ? columns(t) : columns;
    const isSuper = user?.roles?.includes('SuperUser');

    const cellCtx = (row) => ({
        onEdit: () => openForm(row),
        onDelete: () => setPending({ kind: 'delete', row }),
        onRestore: () => setPending({ kind: 'restore', row }),
        onEnableDisable: () => setPending({ kind: 'toggle', row }),
        loggedInUser: user,
        navigate,
        reload,
        t,
    });

    const renderCell = (col, row) => {
        const ctx = cellCtx(row);
        if (col.id === 'actions' && !col.render) {
            const ra = { ...DEFAULT_ROW_ACTIONS, ...(rowActions || {}) };
            return (
                <RowActions
                    toggle={ra.toggle && apiEndpoints.enableDisable ? { checked: !row.isDisabled, onChange: ctx.onEnableDisable } : null}
                    viewTo={ra.viewTo ? ra.viewTo(row) : undefined}
                    onView={ra.view ? ctx.onEdit : undefined}
                    onEdit={ra.edit && !ra.view ? ctx.onEdit : undefined}
                    onDelete={ra.delete && apiEndpoints.delete ? ctx.onDelete : undefined}
                    onRestore={ra.restore && apiEndpoints.restore ? ctx.onRestore : undefined}
                    isDeleted={row.isDeleted}
                    canRestore={isSuper}
                    extra={ra.extra ? ra.extra(row, ctx) : []}
                />
            );
        }
        if (col.render) return col.render(row, ctx);
        const v = row[col.id];
        return v == null || v === '' ? <span style={{ color: 'var(--app-text-faint)' }}>—</span> : v;
    };

    const canBulkDelete = !!apiEndpoints.delete && (rowActions?.delete ?? true);
    const canBulkToggle = !!apiEndpoints.enableDisable && (rowActions?.toggle ?? true);
    const selectable = config.selectable ?? (canBulkDelete || canBulkToggle || !!config.bulkActions);

    const bulkActions = (sel, clear) => (
        <>
            {config.bulkActions?.({ selected: sel, clear, reload, t, navigate })}
            {canBulkToggle && (
                <>
                    <Button size="small" variant="outlined" color="inherit" startIcon={<LuToggleRight />} onClick={() => bulkRun(sel, 'enable', clear)}>
                        {t('ENABLE', 'Enable')}
                    </Button>
                    <Button size="small" variant="outlined" color="inherit" startIcon={<LuToggleLeft />} onClick={() => bulkRun(sel, 'disable', clear)}>
                        {t('DISABLE', 'Disable')}
                    </Button>
                </>
            )}
            {canBulkDelete && (
                <Button size="small" variant="contained" color="error" startIcon={<LuTrash2 />} onClick={() => bulkRun(sel, 'delete', clear)}>
                    {t('DELETE', 'Delete')}
                </Button>
            )}
        </>
    );

    // ------------------------------------------------------------------ confirmation copy
    // Keep the last request's copy while the dialog animates closed (no text flash).
    const lastPending = useRef(null);
    if (pending) lastPending.current = pending;
    const shown = pending || lastPending.current;
    const pendingCopy = (() => {
        if (!shown) return {};
        const name = t(resourceKey);
        if (shown.kind === 'delete') return { title: t('CONFIRM_DELETE_TITLE'), message: t('CONFIRM_DELETE_DESCRIPTION', { name }), variant: 'danger', confirmText: t('DELETE', 'Delete') };
        if (shown.kind === 'restore') return { title: t('CONFIRM_RESTORE_TITLE'), message: t('CONFIRM_RESTORE_DESCRIPTION', { name }), variant: 'success', confirmText: t('RESTORE', 'Restore') };
        return shown.row.isDisabled
            ? { title: t('CONFIRM_ENABLE_TITLE'), message: t('CONFIRM_ENABLE_DESCRIPTION', { name }), variant: 'success', confirmText: t('ENABLE', 'Enable') }
            : { title: t('CONFIRM_DISABLE_TITLE'), message: t('CONFIRM_DISABLE_DESCRIPTION', { name }), variant: 'warning', confirmText: t('DISABLE', 'Disable') };
    })();

    // ------------------------------------------------------------------ render
    const addButton = !hideAdd && (
        <Button variant="contained" startIcon={<LuPlus />} onClick={() => openForm(null)}>
            {t('ADD')} {t(resourceKey)}
        </Button>
    );

    const statsNode = stats?.length > 0 ? (
        <Box className="ui-grid-stats compact">
            {stats.map(s => (
                <StatCard
                    key={s.key}
                    label={s.label}
                    value={s.value}
                    icon={s.icon}
                    color={s.color}
                    caption={s.caption}
                    active={activeStat === s.key}
                    onClick={s.filter ? () => {
                        if (activeStat === s.key) { clearFilters(); return; }
                        setActiveStat(s.key);
                        applyFilter({ ...initialFilter, ...s.filter(auxData) });
                    } : undefined}
                />
            ))}
        </Box>
    ) : null;

    const filterCount = activeFilters.length;

    return (
        <Box className="ui-page">
            <DataTable
                title={pageTitle}
                count={totalCount}
                actions={(headerActions || addButton) ? (
                    <>
                        {headerActions && headerActions({ t, navigate, reload })}
                        {addButton}
                    </>
                ) : undefined}
                belowToolbar={statsNode}
                columns={resolvedColumns}
                rows={rows}
                loading={loading}
                totalCount={totalCount}
                page={page}
                rowsPerPage={rowsPerPage}
                onPageChange={setPage}
                onRowsPerPageChange={(n) => { setRowsPerPage(n); setPage(0); }}
                renderCell={renderCell}
                search={hasSearch ? {
                    value: searchValue,
                    onChange: (v) => applyFilter({ ...applied, [searchKey]: v }),
                    placeholder: config.searchPlaceholder ? t(config.searchPlaceholder) : undefined,
                } : undefined}
                onRefresh={reload}
                onOpenFilters={!hideFilter && filterStructure ? () => setDrawerOpen(true) : undefined}
                activeFilterCount={filterCount}
                activeFilters={activeFilters}
                onClearFilters={clearFilters}
                selectable={selectable}
                bulkActions={bulkActions}
                onRowClick={rowLink ? (row) => navigate(rowLink(row)) : undefined}
                storageKey={storageKey}
                exportFileName={storageKey}
                emptyAction={!hideAdd && !filterCount && !searchValue ? addButton : (filterCount || searchValue) ? (
                    <Button variant="outlined" color="inherit" onClick={clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>
                ) : undefined}
            />

            {/* add / edit */}
            <FormDialog
                open={form.open}
                title={t(resourceKey)}
                onClose={closeForm}
                onSubmit={handleSubmit}
                isEdit={!!form.editId}
                errors={form.errors}
                id={form.editId}
                dirty={dirty}
                maxWidth={config.formMaxWidth}
                readOnly={!!rowActions?.view}
                icon={icon}
            >
                <div style={{ display: 'contents' }} onKeyDownCapture={markTouched} onInputCapture={markTouched} onMouseDownCapture={markTouched} onPasteCapture={markTouched} onDropCapture={markTouched}>
                {formStructure && formStructure({
                    formData: form.data,
                    setFormData,
                    errors: form.errors,
                    auxData,
                    loggedInUser: user,
                })}
                </div>
            </FormDialog>

            {/* single-row confirmation */}
            <ConfirmDialog
                open={!!pending}
                onClose={() => setPending(null)}
                onConfirm={runRowAction}
                details={shown ? [displayName(shown.row)].filter(Boolean) : undefined}
                {...pendingCopy}
            />

            {/* filters drawer */}
            {filterStructure && (
                <MuiDrawer
                    anchor={i18n.language === 'ar' ? 'left' : 'right'}
                    open={drawerOpen}
                    onClose={() => setDrawerOpen(false)}
                    slotProps={{ paper: { className: 'ui-drawer' } }}
                >
                    <Box className="ui-drawer-head">
                        <Typography className="ui-drawer-title"><LuListFilter />{t('FILTERS', 'Filters')}</Typography>
                        <IconButton size="small" onClick={() => setDrawerOpen(false)} aria-label={t('CLOSE', 'Close')}><LuX /></IconButton>
                    </Box>
                    <Box className="ui-drawer-body">
                        {filterStructure({
                            filterData,
                            setFilterData,
                            onApply: () => { setApplied(filterData); setPage(0); setActiveStat(null); },
                            onClear: clearFilters,
                            onClose: () => setDrawerOpen(false),
                            auxData,
                        })}
                    </Box>
                </MuiDrawer>
            )}
        </Box>
    );
});

export default HyvePage;
