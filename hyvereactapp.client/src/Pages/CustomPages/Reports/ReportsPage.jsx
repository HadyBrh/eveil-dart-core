import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import dayjs from 'dayjs';
import {
    Box, Button, Chip, CircularProgress, Paper, Tab, Table, TableBody, TableCell, TableContainer, TableHead,
    TableRow, Tabs, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
    BadgeDollarSign, ChartColumn, Download, HandCoins, Package, PackageX, Receipt, ShoppingBag, Users, Wallet,
} from 'lucide-react';
import PageHeader from '../../../Components/ui/PageHeader';
import SectionCard from '../../../Components/ui/SectionCard';
import StatCard from '../../../Components/ui/StatCard';
import StatusChip from '../../../Components/ui/StatusChip';
import { useSnackbar } from '../../../Components/SnackbarProvider';
import { ORDER_CHANNELS, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, money } from '../../../Utilities/orderLabels';

/*
  Dashboard → Store → Reports
    Sales             — revenue, orders, customers, what sold, where, how people paid
    Products & stock  — every product: in stock or not, units sold, revenue, last sale
  Both can be downloaded as an Excel file for the chosen dates.
*/

const PRESETS = [
    { id: '7', label: '7 days', range: () => [dayjs().subtract(6, 'day'), dayjs()] },
    { id: '30', label: '30 days', range: () => [dayjs().subtract(29, 'day'), dayjs()] },
    { id: '90', label: '90 days', range: () => [dayjs().subtract(89, 'day'), dayjs()] },
    { id: 'month', label: 'This month', range: () => [dayjs().startOf('month'), dayjs()] },
    { id: 'lastMonth', label: 'Last month', range: () => [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
    { id: 'year', label: 'This year', range: () => [dayjs().startOf('year'), dayjs()] },
];
const fmt = (d) => d.format('YYYY-MM-DD');

const STOCK_CHIP = {
    'In stock': 'success',
    'Some options out': 'warning',
    'Low stock': 'warning',
    'Out of stock': 'error',
};

// ------------------------------------------------------------------ small pieces

function ChartTooltip({ active, payload, label, granularity }) {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    return (
        <Paper elevation={3} sx={{ px: 1.5, py: 1, fontSize: 13 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {dayjs(label).format(granularity === 'month' ? 'MMMM YYYY' : 'ddd D MMM YYYY')}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{money(p.revenue)}</Typography>
            <Typography variant="caption">{p.orders} order{p.orders === 1 ? '' : 's'}</Typography>
        </Paper>
    );
}

// A table whose last numeric column also gets a thin bar (share of the biggest row)
function BreakdownTable({ columns, rows, barKey, empty = 'Nothing in this period.' }) {
    const max = Math.max(1, ...rows.map((r) => Number(r[barKey]) || 0));
    if (!rows.length) return <Typography variant="body2" sx={{ color: 'text.secondary', py: 2 }}>{empty}</Typography>;
    return (
        <TableContainer>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        {columns.map((c) => <TableCell key={c.key} align={c.align}>{c.label}</TableCell>)}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map((r, i) => (
                        <TableRow key={i} hover>
                            {columns.map((c) => (
                                <TableCell key={c.key} align={c.align} sx={{ whiteSpace: c.key === barKey ? 'nowrap' : undefined }}>
                                    {c.render ? c.render(r) : r[c.key]}
                                    {c.key === barKey && (
                                        <Box sx={{ mt: 0.5, height: 4, borderRadius: 2, bgcolor: 'action.hover', overflow: 'hidden' }}>
                                            <Box sx={{ height: '100%', width: `${((Number(r[barKey]) || 0) / max) * 100}%`, bgcolor: 'primary.main', borderRadius: 2 }} />
                                        </Box>
                                    )}
                                </TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}

const grid = (min) => ({ display: 'grid', gap: 2, gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` });

// ------------------------------------------------------------------ sales tab

function SalesTab({ data, t }) {
    const k = data.kpis;
    const countTotal = (labelOf) => [
        { key: 'key', label: '', render: (r) => labelOf(r.key) },
        { key: 'count', label: 'Orders', align: 'right' },
        { key: 'total', label: 'Total', align: 'right', render: (r) => money(r.total) },
    ];

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={grid(190)}>
                <StatCard label="Revenue" value={money(k.revenue)} icon={<BadgeDollarSign size={18} />} delta={k.revenueChange} caption="vs previous period" />
                <StatCard label="Orders" value={k.orders} icon={<ShoppingBag size={18} />} delta={k.ordersChange} caption="vs previous period" color="info" />
                <StatCard label="Average order" value={money(k.averageOrder)} icon={<Receipt size={18} />} color="info" />
                <StatCard label="Pieces sold" value={k.itemsSold} icon={<Package size={18} />} color="info" />
                <StatCard label="Paid" value={money(k.collected)} icon={<Wallet size={18} />} color="success" />
                <StatCard label="Not paid yet" value={money(k.outstanding)} icon={<HandCoins size={18} />} color="warning" />
                <StatCard label="Customers" value={k.customers} icon={<Users size={18} />} caption={`${k.newCustomers} new · ${k.returningCustomers} returning`} />
                <StatCard label="Cancelled" value={k.cancelled} icon={<PackageX size={18} />} caption={`${money(k.cancelledValue)} lost`} color="error" />
            </Box>

            <SectionCard
                title={data.range.granularity === 'month' ? 'Revenue per month' : 'Revenue per day'}
                subtitle={`${money(k.revenue)} from ${k.orders} orders · discounts ${money(k.discounts)} · delivery fees ${money(k.deliveryFees)}`}
            >
                <Box sx={{ height: 280 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="var(--app-primary, #4269d0)" stopOpacity={0.22} />
                                    <stop offset="100%" stopColor="var(--app-primary, #4269d0)" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} stroke="var(--app-border, #e6e6e6)" />
                            <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24}
                                tick={{ fontSize: 12, fill: 'var(--app-text-muted, #767676)' }}
                                tickFormatter={(d) => dayjs(d).format(data.range.granularity === 'month' ? 'MMM YY' : 'D MMM')} />
                            <YAxis tickLine={false} axisLine={false} width={56}
                                tick={{ fontSize: 12, fill: 'var(--app-text-muted, #767676)' }}
                                tickFormatter={(v) => `$${v >= 1000 ? `${Math.round(v / 100) / 10}k` : v}`} />
                            <Tooltip content={<ChartTooltip granularity={data.range.granularity} />} cursor={{ stroke: 'var(--app-text-muted, #999)', strokeDasharray: '3 3' }} />
                            <Area type="monotone" dataKey="revenue" name="Revenue" stroke="var(--app-primary, #4269d0)" strokeWidth={2}
                                fill="url(#revFill)" activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--app-surface, #fff)' }} />
                        </AreaChart>
                    </ResponsiveContainer>
                </Box>
            </SectionCard>

            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, alignItems: 'start' }}>
                <SectionCard title="Best-selling products" subtitle="By revenue (line totals, before order discounts)">
                    <BreakdownTable rows={data.topProducts} barKey="revenue" columns={[
                        { key: 'name', label: 'Product' },
                        { key: 'quantity', label: 'Sold', align: 'right' },
                        { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => money(r.revenue) },
                    ]} />
                </SectionCard>
                <SectionCard title="By category">
                    <BreakdownTable rows={data.byCategory} barKey="revenue" columns={[
                        { key: 'key', label: 'Category' },
                        { key: 'quantity', label: 'Sold', align: 'right' },
                        { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => money(r.revenue) },
                    ]} />
                </SectionCard>
            </Box>

            <Box sx={grid(320)}>
                <SectionCard title="Order status" subtitle="Including cancelled">
                    <BreakdownTable rows={data.byStatus} barKey="total" columns={countTotal((s) => {
                        const st = ORDER_STATUSES[s];
                        return st ? <StatusChip label={t(st.key)} color={st.color} /> : s;
                    })} />
                </SectionCard>
                <SectionCard title="Where orders came from">
                    <BreakdownTable rows={data.byChannel} barKey="total" columns={countTotal((c) => ORDER_CHANNELS[c] || c)} />
                </SectionCard>
                <SectionCard title="Payment method">
                    <BreakdownTable rows={data.byPaymentMethod} barKey="total" columns={countTotal((m) => t(PAYMENT_METHODS[m] || m))} />
                </SectionCard>
                <SectionCard title="Payment status">
                    <BreakdownTable rows={data.byPaymentStatus} barKey="total" columns={countTotal((s) => {
                        const st = PAYMENT_STATUSES[s];
                        return st ? <StatusChip label={t(st.key)} color={st.color} /> : s;
                    })} />
                </SectionCard>
                <SectionCard title="Top delivery areas">
                    <BreakdownTable rows={data.byArea} barKey="count" columns={[
                        { key: 'key', label: 'Area' },
                        { key: 'count', label: 'Orders', align: 'right' },
                        { key: 'total', label: 'Total', align: 'right', render: (r) => money(r.total) },
                    ]} />
                </SectionCard>
                <SectionCard title="Promo codes">
                    <BreakdownTable rows={data.promoCodes} barKey="orders" empty="No promo codes used in this period." columns={[
                        { key: 'code', label: 'Code', render: (r) => <strong>{r.code}</strong> },
                        { key: 'orders', label: 'Orders', align: 'right' },
                        { key: 'discount', label: 'Discount', align: 'right', render: (r) => money(r.discount) },
                    ]} />
                </SectionCard>
            </Box>

            <SectionCard title="Top customers" subtitle="Grouped by phone number">
                <BreakdownTable rows={data.topCustomers} barKey="spent" columns={[
                    { key: 'name', label: 'Customer', render: (r) => (<>{r.name}{r.returning && <Chip size="small" label="returning" sx={{ ml: 1 }} />}</>) },
                    { key: 'phone', label: 'Phone' },
                    { key: 'orders', label: 'Orders', align: 'right' },
                    { key: 'spent', label: 'Spent', align: 'right', render: (r) => money(r.spent) },
                ]} />
            </SectionCard>
        </Box>
    );
}

// ------------------------------------------------------------------ products tab

const PRODUCT_FILTERS = [
    { id: 'all', label: 'All', test: () => true },
    { id: 'out', label: 'Out of stock', test: (p) => p.stock === 'Out of stock' },
    { id: 'low', label: 'Low stock', test: (p) => p.stock === 'Low stock' },
    { id: 'some', label: 'Some options out', test: (p) => p.stock === 'Some options out' },
    { id: 'notSold', label: 'Not sold in this period', test: (p) => p.unitsSold === 0 && p.status === 'Visible' },
    { id: 'hidden', label: 'Hidden from shop', test: (p) => p.status === 'Hidden' },
];

function ProductsTab({ data }) {
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const s = data.summary;
    const rows = useMemo(() => {
        const f = PRODUCT_FILTERS.find((x) => x.id === filter) || PRODUCT_FILTERS[0];
        const q = search.trim().toLowerCase();
        return data.items.filter((p) => f.test(p) && (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)));
    }, [data, filter, search]);
    const maxRevenue = Math.max(1, ...data.items.map((p) => p.revenue));

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={grid(170)}>
                <StatCard label="Products" value={s.products} caption={`${s.visible} shown · ${s.hidden} hidden`} icon={<Package size={18} />} onClick={() => setFilter('all')} active={filter === 'all'} />
                <StatCard label="Out of stock" value={s.outOfStock} color="error" icon={<PackageX size={18} />} onClick={() => setFilter('out')} active={filter === 'out'} />
                <StatCard label="Low stock" value={s.lowStock} color="warning" onClick={() => setFilter('low')} active={filter === 'low'} />
                <StatCard label="Some options out" value={s.someOptionsOut} color="warning" onClick={() => setFilter('some')} active={filter === 'some'} />
                <StatCard label="Not sold in period" value={s.notSold} color="info" onClick={() => setFilter('notSold')} active={filter === 'notSold'} />
                <StatCard label="Pieces sold" value={s.unitsSold} caption={money(s.revenue)} color="success" icon={<ChartColumn size={18} />} />
            </Box>

            <SectionCard
                title="Products & stock"
                subtitle="Sales columns count the chosen dates; “Last sold” is all-time."
                action={<TextField size="small" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />}
                noPadding
            >
                <Box sx={{ px: 2, pt: 1.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {PRODUCT_FILTERS.map((f) => (
                        <Chip key={f.id} label={f.label} onClick={() => setFilter(f.id)} color={filter === f.id ? 'primary' : 'default'} variant={filter === f.id ? 'filled' : 'outlined'} />
                    ))}
                </Box>
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Product</TableCell>
                                <TableCell>Category</TableCell>
                                <TableCell align="right">Price</TableCell>
                                <TableCell>Stock</TableCell>
                                <TableCell>Left</TableCell>
                                <TableCell align="right">Sold</TableCell>
                                <TableCell align="right">Orders</TableCell>
                                <TableCell align="right">Revenue</TableCell>
                                <TableCell>Last sold</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map((p, i) => (
                                <TableRow key={i} hover>
                                    <TableCell>
                                        {p.name}
                                        {p.status === 'Hidden' && <Chip size="small" label="hidden" variant="outlined" sx={{ ml: 1 }} />}
                                    </TableCell>
                                    <TableCell>{p.category}</TableCell>
                                    <TableCell align="right">{money(p.price)}</TableCell>
                                    <TableCell>
                                        <StatusChip label={p.stock} color={STOCK_CHIP[p.stock] || 'default'} />
                                        {p.outOfStockOptions && <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', mt: 0.5 }}>Out: {p.outOfStockOptions}</Typography>}
                                    </TableCell>
                                    <TableCell sx={{ color: p.left == null ? 'text.secondary' : undefined }}>{p.left ?? 'not counted'}</TableCell>
                                    <TableCell align="right">{p.unitsSold}</TableCell>
                                    <TableCell align="right">{p.ordersCount}</TableCell>
                                    <TableCell align="right" sx={{ minWidth: 110 }}>
                                        {money(p.revenue)}
                                        <Box sx={{ mt: 0.5, height: 4, borderRadius: 2, bgcolor: 'action.hover', overflow: 'hidden' }}>
                                            <Box sx={{ height: '100%', width: `${(p.revenue / maxRevenue) * 100}%`, bgcolor: 'primary.main' }} />
                                        </Box>
                                    </TableCell>
                                    <TableCell sx={{ whiteSpace: 'nowrap', color: p.lastSold ? undefined : 'text.secondary' }}>{p.lastSold || 'never'}</TableCell>
                                </TableRow>
                            ))}
                            {rows.length === 0 && (
                                <TableRow><TableCell colSpan={9} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No products here.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </SectionCard>
        </Box>
    );
}

// ------------------------------------------------------------------ page

export default function ReportsPage() {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const [tab, setTab] = useState('sales');
    const [preset, setPreset] = useState('30');
    const [from, setFrom] = useState(fmt(dayjs().subtract(29, 'day')));
    const [to, setTo] = useState(fmt(dayjs()));
    const [data, setData] = useState({});           // { sales, products } for the current dates
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const choosePreset = (id) => {
        if (!id) return;
        setPreset(id);
        const p = PRESETS.find((x) => x.id === id);
        if (p) { const [a, b] = p.range(); setFrom(fmt(a)); setTo(fmt(b)); }
    };

    useEffect(() => {
        if (!from || !to) return undefined;
        let alive = true;
        const endpoint = tab === 'sales' ? 'Sales' : 'Products';
        // eslint-disable-next-line react-hooks/set-state-in-effect -- show the spinner while the new dates load
        setLoading(true);
        axios.get(`/api/Reports/${endpoint}`, { params: { from, to } })
            .then((r) => { if (alive) { setData((d) => ({ ...d, [tab]: r.data })); setError(''); } })
            .catch(() => alive && setError('Could not load the report. Please try again.'))
            .finally(() => alive && setLoading(false));
        return () => { alive = false; };
    }, [tab, from, to]);

    const exportExcel = async () => {
        try {
            const r = await axios.get('/api/Reports/Export', { params: { kind: tab, from, to }, responseType: 'blob' });
            const url = URL.createObjectURL(r.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${tab}-${from}-to-${to}.xlsx`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            showMessage('Could not create the Excel file.', 'error');
        }
    };

    const current = data[tab];

    return (
        <Box>
            <PageHeader
                title={t('REPORTS', 'Reports')}
                subtitle="Sales, products and stock for any dates you choose."
                icon={<ChartColumn />}
                actions={<Button variant="outlined" startIcon={<Download size={16} />} onClick={exportExcel}>Download Excel</Button>}
            >
                <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mt: 1 }}>
                    <Tab value="sales" label="Sales" />
                    <Tab value="products" label="Products & stock" />
                </Tabs>
            </PageHeader>

            {/* dates: one row above the report */}
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 3 }}>
                <ToggleButtonGroup size="small" exclusive value={preset} onChange={(_, v) => choosePreset(v)}>
                    {PRESETS.map((p) => <ToggleButton key={p.id} value={p.id} sx={{ textTransform: 'none', px: 1.5 }}>{p.label}</ToggleButton>)}
                </ToggleButtonGroup>
                <TextField size="small" type="date" label="From" value={from}
                    onChange={(e) => { setPreset(null); setFrom(e.target.value); }} slotProps={{ inputLabel: { shrink: true } }} />
                <TextField size="small" type="date" label="To" value={to}
                    onChange={(e) => { setPreset(null); setTo(e.target.value); }} slotProps={{ inputLabel: { shrink: true } }} />
                {loading && <CircularProgress size={20} />}
            </Box>

            {error && <Typography sx={{ color: 'error.main', mb: 2 }}>{error}</Typography>}
            {!current ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>
            ) : (
                <Box sx={{ opacity: loading ? 0.6 : 1, transition: 'opacity .2s' }}>
                    {tab === 'sales' ? <SalesTab data={current} t={t} /> : <ProductsTab data={current} />}
                </Box>
            )}
        </Box>
    );
}
