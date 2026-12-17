/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useMemo, useState } from 'react';
import {
    Box, Button, Checkbox, Chip, Divider, IconButton, InputAdornment, LinearProgress, ListItemIcon,
    ListItemText, Menu, MenuItem, Skeleton, Table, TableBody, TableCell, TableContainer,
    TableHead, TablePagination, TableRow, TableSortLabel, TextField, Tooltip, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import TablePaginationActions from '../TablePaginationActions';
import EmptyState from './EmptyState';
import { Columns3 as LuColumns3, Download as LuDownload, ListFilter as LuListFilter, RefreshCw as LuRefreshCw, Rows3 as LuRows3, Rows4 as LuRows4, Search as LuSearch, SlidersHorizontal as LuSlidersHorizontal, X as LuX } from 'lucide-react';
import { siteTodayIso } from './cells';

/*
  DataTable — the one table used across the back office.

  Server-paged (page / rowsPerPage / totalCount come from the caller) with
  client-side extras that never need an API change:
    • debounced search box            • sortable columns (current page)
    • show / hide columns (persisted) • comfortable / compact density (persisted)
    • row selection + bulk-action bar • CSV export of the visible page
    • active-filter chips             • skeleton loading + animated rows
    • friendly empty state            • sticky header, horizontal scroll on mobile

  Column shape: { id, label, minWidth, align, render(row, ctx), sortable, sortValue(row),
                  exportValue(row), hideable (default true), defaultHidden }
*/

const readPref = (key, fallback) => {
    try {
        const v = localStorage.getItem(key);
        return v == null ? fallback : JSON.parse(v);
    } catch { return fallback; }
};
const writePref = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
};

const csvEscape = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const plainValue = (col, row) => {
    if (col.exportValue) return col.exportValue(row);
    const v = row[col.id];
    if (v == null) return '';
    if (typeof v === 'object') return '';
    return v;
};

const compare = (a, b) => {
    if (a == null && b == null) return 0;
    if (a == null) return -1;
    if (b == null) return 1;
    const na = Number(a), nb = Number(b);
    if (!isNaN(na) && !isNaN(nb) && a !== '' && b !== '') return na - nb;
    const da = Date.parse(a), db = Date.parse(b);
    if (!isNaN(da) && !isNaN(db) && /\d{4}-\d{2}-\d{2}/.test(String(a))) return da - db;
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
};

export default function DataTable({
    columns,
    rows = [],
    loading = false,
    totalCount,
    page = 0,
    rowsPerPage = 10,
    rowsPerPageOptions = [10, 25, 50, 100],
    onPageChange,
    onRowsPerPageChange,
    getRowId = (r) => r.id,
    renderCell,                 // (column, row) => node — lets HyvePage inject action handlers
    search,                     // { value, onChange, placeholder }
    toolbarStart,               // nodes right after the title
    count,                      // number shown next to the title
    titleVariant = 'page',      // 'page' (list page heading) | 'section' (table inside a page)
    actions,                    // primary page actions (right end of the toolbar)
    belowToolbar,               // e.g. KPI tiles, rendered between toolbar and table
    toolbarEnd,                 // extra nodes before the built-in tools
    onRefresh,
    onOpenFilters,
    activeFilterCount = 0,
    activeFilters = [],         // [{ key, label, onRemove }]
    onClearFilters,
    selectable = false,
    bulkActions,                // (selectedRows, clear) => node
    onRowClick,
    rowSx,                      // (row) => sx
    exportFileName = 'export',
    storageKey,                 // persists column visibility + density
    emptyTitle,
    emptyDescription,
    emptyAction,
    maxHeight = 'calc(100vh - 220px)',
    title,
}) {
    const { t } = useTranslation();

    const prefKey = storageKey ? `dt:${storageKey}` : null;
    const [hidden, setHidden] = useState(() =>
        prefKey ? readPref(`${prefKey}:hidden`, columns.filter(c => c.defaultHidden).map(c => c.id))
            : columns.filter(c => c.defaultHidden).map(c => c.id));
    // Compact rows by default; a user's own choice is remembered per table (":density" key —
    // the older ":dense" key saved the previous comfortable default for everyone, so it is ignored).
    const [dense, setDense] = useState(() => (prefKey ? readPref(`${prefKey}:density`, "compact") !== "comfortable" : true));
    const [sort, setSort] = useState({ id: null, dir: 'asc' });
    const [selected, setSelected] = useState([]);
    const [colMenu, setColMenu] = useState(null);
    const [viewMenu, setViewMenu] = useState(null);
    const [searchText, setSearchText] = useState(search?.value ?? '');

    useEffect(() => { if (prefKey) writePref(`${prefKey}:hidden`, hidden); }, [hidden]);
    useEffect(() => { if (prefKey) writePref(`${prefKey}:density`, dense ? "compact" : "comfortable"); }, [dense]);

    // Keep the local box in sync when the caller resets the search (e.g. "clear filters").
    useEffect(() => { setSearchText(search?.value ?? ''); }, [search?.value]);

    // Debounce typing → caller.
    useEffect(() => {
        if (!search?.onChange) return;
        if ((search.value ?? '') === searchText) return;
        const id = setTimeout(() => search.onChange(searchText), 400);
        return () => clearTimeout(id);
    }, [searchText]);

    // A new page of data invalidates any selection.
    useEffect(() => { setSelected([]); }, [rows]);

    const visibleColumns = columns.filter(c => !hidden.includes(c.id));

    const sortedRows = useMemo(() => {
        if (!sort.id) return rows;
        const col = columns.find(c => c.id === sort.id);
        if (!col) return rows;
        const getter = col.sortValue || ((r) => r[col.id]);
        const out = [...rows].sort((a, b) => compare(getter(a), getter(b)));
        return sort.dir === 'desc' ? out.reverse() : out;
    }, [rows, sort, columns]);

    const isSortable = (c) => c.sortable !== false && c.id !== 'actions' && (c.sortValue || !c.render || c.sortable);

    const toggleSort = (id) =>
        setSort(prev => (prev.id !== id ? { id, dir: 'asc' } : prev.dir === 'asc' ? { id, dir: 'desc' } : { id: null, dir: 'asc' }));

    const allIds = sortedRows.map(getRowId);
    const allChecked = allIds.length > 0 && allIds.every(id => selected.includes(id));
    const someChecked = selected.length > 0 && !allChecked;
    const toggleAll = () => setSelected(allChecked ? [] : allIds);
    const toggleOne = (id) => setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
    const selectedRows = sortedRows.filter(r => selected.includes(getRowId(r)));

    const exportCsv = () => {
        const cols = visibleColumns.filter(c => c.id !== 'actions');
        const source = selectedRows.length ? selectedRows : sortedRows;
        const lines = [
            cols.map(c => csvEscape(typeof c.label === 'string' ? c.label : c.id)).join(','),
            ...source.map(r => cols.map(c => csvEscape(plainValue(c, r))).join(',')),
        ];
        const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${exportFileName}-${siteTodayIso()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const cellPadY = dense ? 0.75 : 1.5;
    const showSkeleton = loading && rows.length === 0;
    const colSpan = visibleColumns.length + (selectable ? 1 : 0);

    return (
        <Box className="dt-root">
            {/* ---------------- toolbar: title · search · filters · view · actions (one row) ---------------- */}
            <Box className="dt-toolbar">
                {title && (
                    <Box className={`dt-title${titleVariant === 'section' ? ' section' : ''}`}>
                        <Typography component="h1" className="dt-title-text">{title}</Typography>
                        {count != null && <span className="dt-count">{Number(count).toLocaleString()}</span>}
                    </Box>
                )}
                {toolbarStart}

                <Box sx={{ flex: 1 }} />

                {search && (
                    <TextField
                        size="small"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder={search.placeholder || t('SEARCH', 'Search…')}
                        className="dt-search"
                        slotProps={{
                            input: {
                                startAdornment: <InputAdornment position="start"><LuSearch /></InputAdornment>,
                                endAdornment: searchText ? (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => { setSearchText(''); search.onChange?.(''); }} aria-label={t('CLEAR', 'Clear')}>
                                            <LuX />
                                        </IconButton>
                                    </InputAdornment>
                                ) : null,
                            },
                        }}
                    />
                )}

                {onOpenFilters && (
                    <Button
                        variant="outlined"
                        color="inherit"
                        onClick={onOpenFilters}
                        startIcon={<LuListFilter />}
                        className={`dt-filter-btn${activeFilterCount ? ' on' : ''}`}
                    >
                        {t('FILTERS', 'Filters')}
                        {activeFilterCount > 0 && <span className="dt-filter-count">{activeFilterCount}</span>}
                    </Button>
                )}

                {toolbarEnd}

                {onRefresh && (
                    <Tooltip title={t('REFRESH', 'Refresh')}>
                        <IconButton className="dt-tool" onClick={onRefresh} aria-label={t('REFRESH', 'Refresh')}>
                            <LuRefreshCw className={loading ? 'dt-spin' : ''} />
                        </IconButton>
                    </Tooltip>
                )}

                <Tooltip title={t('VIEW_OPTIONS', 'View options')}>
                    <IconButton className="dt-tool" onClick={(e) => setViewMenu(e.currentTarget)} aria-label={t('VIEW_OPTIONS', 'View options')}>
                        <LuSlidersHorizontal />
                    </IconButton>
                </Tooltip>
                <Menu anchorEl={viewMenu} open={!!viewMenu} onClose={() => setViewMenu(null)}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
                    <MenuItem onClick={(e) => { setColMenu(viewMenu); setViewMenu(null); e.stopPropagation(); }}>
                        <ListItemIcon><LuColumns3 /></ListItemIcon><ListItemText primary={t('COLUMNS', 'Columns')} />
                    </MenuItem>
                    <MenuItem onClick={() => { setDense(d => !d); setViewMenu(null); }}>
                        <ListItemIcon>{dense ? <LuRows3 /> : <LuRows4 />}</ListItemIcon>
                        <ListItemText primary={dense ? t('DENSITY_COMFORTABLE', 'Comfortable rows') : t('DENSITY_COMPACT', 'Compact rows')} />
                    </MenuItem>
                    <MenuItem disabled={!rows.length} onClick={() => { exportCsv(); setViewMenu(null); }}>
                        <ListItemIcon><LuDownload /></ListItemIcon><ListItemText primary={t('EXPORT_PAGE_CSV', 'Export to CSV')} />
                    </MenuItem>
                </Menu>

                {actions && <Box className="dt-actions">{actions}</Box>}
            </Box>

            {belowToolbar}

            {/* active filter chips */}
            {activeFilters.length > 0 && (
                <Box className="dt-chips">
                    <Typography
                        variant="caption"
                        sx={{
                            color: "text.secondary",
                            mr: 0.5
                        }}>{t('ACTIVE_FILTERS', 'Filters')}:</Typography>
                    {activeFilters.map(f => (
                        <Chip key={f.key} size="small" label={f.label} onDelete={f.onRemove} className="dt-filter-chip" />
                    ))}
                    {onClearFilters && (
                        <Chip size="small" variant="outlined" label={t('CLEAR_ALL', 'Clear all')} onClick={onClearFilters} />
                    )}
                </Box>
            )}

            {/* bulk-action bar */}
            {selectable && selected.length > 0 && (
                <Box className="dt-bulk">
                    <Typography variant="body2" sx={{
                        fontWeight: 600
                    }}>
                        {t('N_SELECTED', '{{count}} selected', { count: selected.length, n: selected.length })}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        {bulkActions?.(selectedRows, () => setSelected([]))}
                        <IconButton size="small" onClick={() => setSelected([])} aria-label={t('CLEAR', 'Clear')}><LuX /></IconButton>
                    </Box>
                </Box>
            )}

            {/* ---------------- table ---------------- */}
            <Box className="dt-frame">
                <Box sx={{ height: 3 }}>{loading && rows.length > 0 && <LinearProgress sx={{ height: 3 }} />}</Box>
                <TableContainer sx={{ maxHeight }}>
                    <Table stickyHeader size={dense ? 'small' : 'medium'}>
                        <TableHead>
                            <TableRow>
                                {selectable && (
                                    <TableCell padding="checkbox" className="dt-th">
                                        <Checkbox size="small" checked={allChecked} indeterminate={someChecked} onChange={toggleAll} />
                                    </TableCell>
                                )}
                                {visibleColumns.map(col => (
                                    <TableCell
                                        key={col.id}
                                        align={col.align}
                                        className="dt-th"
                                        sx={{ minWidth: col.minWidth, ...(col.id === 'actions' ? { width: 1, whiteSpace: 'nowrap' } : {}) }}
                                        sortDirection={sort.id === col.id ? sort.dir : false}
                                    >
                                        {isSortable(col) ? (
                                            <TableSortLabel
                                                active={sort.id === col.id}
                                                direction={sort.id === col.id ? sort.dir : 'asc'}
                                                onClick={() => toggleSort(col.id)}
                                            >
                                                {col.label}
                                            </TableSortLabel>
                                        ) : col.label}
                                    </TableCell>
                                ))}
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {showSkeleton && Array.from({ length: Math.min(rowsPerPage, 8) }).map((_, i) => (
                                <TableRow key={`sk-${i}`}>
                                    {selectable && <TableCell padding="checkbox"><Skeleton variant="rounded" width={18} height={18} /></TableCell>}
                                    {visibleColumns.map((c, j) => (
                                        <TableCell key={c.id} sx={{ py: cellPadY }}>
                                            <Skeleton variant="text" width={`${55 + ((i * 7 + j * 13) % 40)}%`} />
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}

                            {!loading && sortedRows.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={colSpan} sx={{ border: 0 }} className="dt-empty-cell">
                                        <EmptyState
                                            title={emptyTitle || t('NO_RECORDS', 'No records found')}
                                            description={emptyDescription || (activeFilters.length || search?.value
                                                ? t('NO_RECORDS_FILTERED', 'Try adjusting your search or filters.')
                                                : t('NO_RECORDS_YET', 'Nothing here yet.'))}
                                            action={emptyAction}
                                        />
                                    </TableCell>
                                </TableRow>
                            )}

                            {sortedRows.map((row, idx) => {
                                const id = getRowId(row);
                                const isSel = selected.includes(id);
                                return (
                                    <TableRow
                                        hover
                                        key={id ?? idx}
                                        selected={isSel}
                                        className={`dt-row${row.isDeleted ? ' dt-row-deleted' : ''}${row.isDisabled ? ' dt-row-disabled' : ''}`}
                                        style={{ animationDelay: `${Math.min(idx, 15) * 22}ms` }}
                                        onClick={onRowClick ? (e) => {
                                            if (e.target.closest('button, a, input, label, [role="checkbox"], .MuiSwitch-root')) return;
                                            onRowClick(row);
                                        } : undefined}
                                        sx={{ cursor: onRowClick ? 'pointer' : undefined, ...(rowSx ? rowSx(row) : {}) }}
                                    >
                                        {selectable && (
                                            <TableCell padding="checkbox">
                                                <Checkbox size="small" checked={isSel} onChange={() => toggleOne(id)} />
                                            </TableCell>
                                        )}
                                        {visibleColumns.map(col => (
                                            <TableCell
                                                key={col.id}
                                                align={col.align}
                                                sx={{
                                                    py: cellPadY,
                                                    ...(col.id === 'actions' ? { width: 1, whiteSpace: 'nowrap' } : {}),
                                                }}
                                                className={col.id === 'actions' ? 'dt-actions-cell' : undefined}
                                            >
                                                {renderCell ? renderCell(col, row) : (col.render ? col.render(row) : (row[col.id] ?? '—'))}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>

                {onPageChange && (
                    <TablePagination
                        rowsPerPageOptions={rowsPerPageOptions}
                        component="div"
                        count={totalCount ?? rows.length}
                        rowsPerPage={rowsPerPage}
                        page={page}
                        onPageChange={(e, p) => onPageChange(p)}
                        onRowsPerPageChange={(e) => onRowsPerPageChange?.(+e.target.value)}
                        labelRowsPerPage={t('ROWS_PER_PAGE')}
                        labelDisplayedRows={({ from, to, count }) =>
                            t('ROWS_DISPLAYED', { from, to, count: count === -1 ? t('MORE_THAN') : count })}
                        ActionsComponent={TablePaginationActions}
                        className="dt-pagination"
                    />
                )}
            </Box>

            {/* column visibility menu */}
            <Menu anchorEl={colMenu} open={!!colMenu} onClose={() => setColMenu(null)} slotProps={{ paper: { sx: { minWidth: 220, maxHeight: 420 } } }}>
                <Typography variant="overline" sx={{ px: 2, color: 'text.secondary' }}>{t('SHOW_COLUMNS', 'Show columns')}</Typography>
                <Divider />
                {columns.filter(c => c.hideable !== false).map(c => {
                    const on = !hidden.includes(c.id);
                    const lastVisible = on && visibleColumns.length === 1;
                    return (
                        <MenuItem
                            key={c.id}
                            dense
                            disabled={lastVisible}
                            onClick={() => setHidden(prev => (on ? [...prev, c.id] : prev.filter(x => x !== c.id)))}
                        >
                            <ListItemIcon><Checkbox size="small" edge="start" checked={on} tabIndex={-1} disableRipple sx={{ p: 0 }} /></ListItemIcon>
                            <ListItemText primary={c.label} />
                        </MenuItem>
                    );
                })}
                {hidden.length > 0 && <Divider />}
                {hidden.length > 0 && (
                    <MenuItem dense onClick={() => setHidden([])} sx={{ color: 'primary.main' }}>{t('SHOW_ALL', 'Show all')}</MenuItem>
                )}
            </Menu>
        </Box>
    );
}
