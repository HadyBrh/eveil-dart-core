import { createTheme, alpha } from '@mui/material/styles';

// Reads a CSS custom property off the root element (the active theme's value).
const token = (name, fallback) => {
    if (typeof window === 'undefined') return fallback;
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
};

// color-mix() / rgba() values can't be fed to MUI's color manipulators — keep only hex.
const hex = (name, fallback) => {
    const v = token(name, fallback);
    return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v : fallback;
};

/*
  Builds the MUI theme from the active CSS theme tokens and applies one quiet,
  professional look to every MUI component app-wide: compact controls, hairline
  borders instead of shadows, sentence-case labels, 8px corners, color only
  where it carries meaning.
*/
export const buildMuiTheme = (isRTL) => {
    const mode = token('--app-mode', 'light') === 'dark' ? 'dark' : 'light';
    const radius = parseInt(token('--app-radius', '8'), 10) || 8;
    const primary = hex('--app-primary', '#2563eb');
    const border = hex('--app-border', '#e4e4e7');
    const surface = hex('--app-surface', '#ffffff');
    const surface2 = hex('--app-surface-2', '#fafafa');
    const surface3 = hex('--app-surface-3', '#f4f4f5');
    const text = hex('--app-text', '#18181b');
    const text2 = hex('--app-text-2', '#3f3f46');
    const muted = hex('--app-text-muted', '#71717a');
    const faint = hex('--app-text-faint', '#a1a1aa');
    const font = token('--app-font', 'Inter, system-ui, sans-serif');

    return createTheme({
        direction: isRTL ? 'rtl' : 'ltr',
        shape: { borderRadius: radius },
        typography: {
            fontFamily: font,
            fontSize: 13.5,
            fontWeightMedium: 500,
            fontWeightBold: 600,
            button: { textTransform: 'none', fontWeight: 500, letterSpacing: 0, fontSize: 13.5 },
            h1: { fontWeight: 650, letterSpacing: '-0.02em', fontSize: '2rem' },
            h2: { fontWeight: 650, letterSpacing: '-0.02em', fontSize: '1.75rem' },
            h3: { fontWeight: 650, letterSpacing: '-0.015em', fontSize: '1.5rem' },
            h4: { fontWeight: 650, letterSpacing: '-0.015em', fontSize: '1.35rem' },
            h5: { fontWeight: 650, letterSpacing: '-0.01em', fontSize: '1.2rem' },
            h6: { fontWeight: 600, fontSize: '1rem' },
            subtitle1: { fontWeight: 600, fontSize: '0.95rem' },
            subtitle2: { fontWeight: 600, fontSize: '0.85rem' },
            body1: { fontSize: '0.9rem' },
            body2: { fontSize: '0.84rem' },
            caption: { fontSize: '0.75rem' },
            overline: { fontWeight: 500, letterSpacing: 0, textTransform: 'none', fontSize: '0.75rem' },
        },
        palette: {
            mode,
            primary: { main: primary, contrastText: token('--app-primary-contrast', '#ffffff') },
            secondary: { main: hex('--app-secondary', '#52525b'), contrastText: token('--app-secondary-contrast', '#ffffff') },
            success: { main: hex('--app-success', '#16a34a') },
            warning: { main: hex('--app-warning', '#d97706') },
            error: { main: hex('--app-error', '#dc2626') },
            info: { main: hex('--app-info', '#2563eb') },
            background: { default: hex('--app-bg', '#fafafa'), paper: surface },
            text: { primary: text, secondary: muted, disabled: faint },
            divider: border,
            action: { hover: alpha(text, 0.04), selected: alpha(text, 0.06) },
        },
        components: {
            MuiCssBaseline: { styleOverrides: { body: { backgroundColor: 'var(--app-bg)' } } },
            MuiButtonBase: { defaultProps: { disableRipple: true } },
            MuiButton: {
                defaultProps: { disableElevation: true },
                styleOverrides: {
                    root: {
                        borderRadius: radius, minHeight: 34, paddingInline: 12, whiteSpace: 'nowrap',
                        transition: 'background-color .12s, border-color .12s, color .12s',
                        '&.Mui-focusVisible': { boxShadow: `0 0 0 3px ${alpha(primary, 0.2)}` },
                        // (MUI 9: was the "outlinedInherit" key)
                        '&.MuiButton-outlined.MuiButton-colorInherit': { borderColor: border, color: text2 },
                    },
                    sizeSmall: { minHeight: 28, paddingInline: 10, fontSize: 12.5 },
                    sizeLarge: { minHeight: 40, paddingInline: 16, fontSize: 14 },
                    startIcon: { marginInlineEnd: 6, '& > *:nth-of-type(1)': { fontSize: 17 } },
                    endIcon: { '& > *:nth-of-type(1)': { fontSize: 17 } },
                    outlined: { borderColor: border, backgroundColor: surface, '&:hover': { borderColor: faint, backgroundColor: surface2 } },
                    text: { '&:hover': { backgroundColor: surface3 } },
                },
            },
            MuiIconButton: {
                styleOverrides: {
                    root: { borderRadius: radius, color: muted, transition: 'background-color .12s, color .12s', '&:hover': { backgroundColor: surface3, color: text } },
                },
            },
            MuiToggleButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, borderColor: border, '&.Mui-selected': { backgroundColor: surface3, color: text } } } },
            MuiPaper: {
                defaultProps: { elevation: 0 },
                styleOverrides: {
                    root: { backgroundImage: 'none' },
                    outlined: { borderColor: border },
                    elevation0: { border: `1px solid ${border}` },
                    elevation1: { border: `1px solid ${border}`, boxShadow: 'none' },
                },
            },
            MuiCard: {
                defaultProps: { elevation: 0, variant: 'outlined' },
                styleOverrides: { root: { border: `1px solid ${border}`, borderRadius: radius + 2, boxShadow: 'none' } },
            },
            MuiCardHeader: {
                styleOverrides: {
                    root: { borderBottom: `1px solid ${border}`, padding: '12px 16px' },
                    title: { fontSize: 14, fontWeight: 600 },
                    subheader: { fontSize: 12.5 },
                },
            },
            MuiCardContent: { styleOverrides: { root: { padding: 16, '&:last-child': { paddingBottom: 16 } } } },
            MuiOutlinedInput: {
                styleOverrides: {
                    root: {
                        borderRadius: radius,
                        backgroundColor: surface,
                        fontSize: 13.5,
                        transition: 'box-shadow .12s',
                        '& .MuiOutlinedInput-notchedOutline': { borderColor: border, top: 0 },
                        '& .MuiOutlinedInput-notchedOutline legend': { display: 'none' },
                        '& .MuiInputBase-input::placeholder': { opacity: 1, color: faint },
                        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: faint },
                        '&.Mui-focused': { boxShadow: `0 0 0 3px ${alpha(primary, 0.14)}` },
                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 1, borderColor: primary },
                    },
                    input: { paddingTop: 10, paddingBottom: 10 },
                    // (MUI 9: was the "inputSizeSmall" key)
                    sizeSmall: { '& .MuiOutlinedInput-input': { paddingTop: 7, paddingBottom: 7 } },
                },
            },
            // Date pickers (x-date-pickers) use their own input — match the 40px field height.
            MuiPickersOutlinedInput: {
                styleOverrides: {
                    root: {
                        borderRadius: radius, backgroundColor: surface, fontSize: 13.5,
                        '& .MuiPickersOutlinedInput-notchedOutline': { borderColor: border, top: 0 },
                        '& .MuiPickersOutlinedInput-notchedOutline legend': { display: 'none' },
                        '&:hover .MuiPickersOutlinedInput-notchedOutline': { borderColor: faint },
                        '&.Mui-focused': { boxShadow: `0 0 0 3px ${alpha(primary, 0.14)}` },
                        '&.Mui-focused .MuiPickersOutlinedInput-notchedOutline': { borderWidth: 1, borderColor: primary },
                    },
                    sectionsContainer: { padding: '10px 0' },
                },
            },
            // Labels sit ABOVE the field (static, like Stripe / Linear) instead of floating
            // inside it — clearer, never overlaps values, and placeholders stay visible.
            MuiInputLabel: {
                styleOverrides: {
                    root: {
                        position: 'relative',
                        transform: 'none !important',
                        fontSize: 13,
                        fontWeight: 500,
                        lineHeight: 1.4,
                        color: text2,
                        marginBottom: 6,
                        maxWidth: '100%',
                        whiteSpace: 'normal',
                        pointerEvents: 'auto',
                        '&.Mui-focused': { color: text2 },
                        '&.Mui-error': { color: hex('--app-error', '#dc2626') },
                        '&.Mui-disabled': { color: faint },
                        '& .MuiFormLabel-asterisk': { color: hex('--app-error', '#dc2626') },
                    },
                },
            },
            MuiFormLabel: { styleOverrides: { root: { fontSize: 13, fontWeight: 500, color: text2, '&.Mui-focused': { color: text2 } } } },
            MuiTextField: { defaultProps: { variant: 'outlined' } },
            MuiSelect: { styleOverrides: { select: { paddingTop: 10, paddingBottom: 10 } } },
            MuiFormHelperText: { styleOverrides: { root: { marginInline: 2, fontSize: 12 } } },
            MuiFormControlLabel: { styleOverrides: { label: { fontSize: 13.5 } } },
            MuiChip: {
                styleOverrides: {
                    root: {
                        fontWeight: 500, borderRadius: 6, fontSize: 12.5,
                        // (MUI 9: were the filledSuccess / filledInfo / … keys)
                        '&.MuiChip-filled.MuiChip-colorSuccess': { backgroundColor: 'var(--tone-good-bg)', color: 'var(--tone-good-fg)' },
                        '&.MuiChip-filled.MuiChip-colorInfo': { backgroundColor: 'var(--tone-ok-bg)', color: 'var(--tone-ok-fg)' },
                        '&.MuiChip-filled.MuiChip-colorWarning': { backgroundColor: 'var(--tone-busy-bg)', color: 'var(--tone-busy-fg)' },
                        '&.MuiChip-filled.MuiChip-colorError': { backgroundColor: 'var(--tone-down-bg)', color: 'var(--tone-down-fg)' },
                        '&.MuiChip-filled.MuiChip-colorPrimary': { backgroundColor: 'var(--app-primary-soft)', color: 'var(--app-primary-soft-text)' },
                        '&.MuiChip-filled.MuiChip-colorSecondary': { backgroundColor: surface3, color: text2, border: `1px solid ${border}` },
                    },
                    sizeSmall: { height: 22, fontSize: 12 },
                    outlined: { borderColor: border },
                    colorDefault: { backgroundColor: 'var(--tone-none-bg)', color: 'var(--tone-none-fg)' },
                    icon: { fontSize: 15 },
                },
            },
            MuiTableCell: {
                styleOverrides: {
                    root: { borderBottomColor: 'var(--app-border-2)', fontSize: 13.5, padding: '10px 12px' },
                    sizeSmall: { padding: '7px 12px' },
                    head: { fontWeight: 500, fontSize: 12.5, color: muted, backgroundColor: surface2, borderBottomColor: border },
                },
            },
            MuiTableRow: { styleOverrides: { root: { '&.MuiTableRow-hover:hover': { backgroundColor: surface2 } } } },
            MuiMenu: {
                styleOverrides: {
                    paper: { borderRadius: 10, border: `1px solid ${border}`, boxShadow: 'var(--app-shadow-lg)', marginTop: 4 },
                    list: { padding: 4 },
                },
            },
            MuiMenuItem: { styleOverrides: { root: { borderRadius: 6, fontSize: 13.5, minHeight: 32, paddingTop: 6, paddingBottom: 6 } } },
            MuiListItemIcon: { styleOverrides: { root: { minWidth: 30, color: muted, '& svg': { fontSize: 18 } } } },
            MuiPopover: { styleOverrides: { paper: { borderRadius: 10 } } },
            MuiAutocomplete: {
                styleOverrides: {
                    paper: { borderRadius: 10, border: `1px solid ${border}`, boxShadow: 'var(--app-shadow-lg)' },
                    option: { borderRadius: 6, margin: '0 4px', fontSize: 13.5 },
                    inputRoot: { '&.MuiOutlinedInput-root': { paddingTop: 3, paddingBottom: 3 }, '&.MuiOutlinedInput-root.MuiInputBase-sizeSmall': { paddingTop: 4, paddingBottom: 4 } },
                    tag: { borderRadius: 6 },
                },
            },
            MuiTooltip: {
                defaultProps: { arrow: false, enterDelay: 400 },
                styleOverrides: { tooltip: { backgroundColor: '#18181b', fontSize: 12, fontWeight: 500, borderRadius: 6, padding: '5px 8px' } },
            },
            MuiDialog: { styleOverrides: { paper: { borderRadius: 12, boxShadow: 'var(--app-shadow-xl)', border: `1px solid ${border}` } } },
            MuiDialogTitle: { styleOverrides: { root: { fontWeight: 600, fontSize: 16 } } },
            MuiDialogActions: { styleOverrides: { root: { padding: '12px 20px' } } },
            MuiAlert: {
                styleOverrides: {
                    root: {
                        borderRadius: 8, alignItems: 'center', fontSize: 13.5, border: '1px solid transparent',
                        // (MUI 9: were the standardSuccess / standardInfo / … keys)
                        '&.MuiAlert-standard.MuiAlert-colorSuccess': { backgroundColor: 'var(--tone-good-bg)', color: 'var(--tone-good-fg)', borderColor: 'color-mix(in srgb, var(--tone-good) 20%, transparent)' },
                        '&.MuiAlert-standard.MuiAlert-colorInfo': { backgroundColor: 'var(--tone-ok-bg)', color: 'var(--tone-ok-fg)', borderColor: 'color-mix(in srgb, var(--tone-ok) 20%, transparent)' },
                        '&.MuiAlert-standard.MuiAlert-colorWarning': { backgroundColor: 'var(--tone-busy-bg)', color: 'var(--tone-busy-fg)', borderColor: 'color-mix(in srgb, var(--tone-busy) 20%, transparent)' },
                        '&.MuiAlert-standard.MuiAlert-colorError': { backgroundColor: 'var(--tone-down-bg)', color: 'var(--tone-down-fg)', borderColor: 'color-mix(in srgb, var(--tone-down) 20%, transparent)' },
                    },
                    icon: { fontSize: 20 },
                },
            },
            MuiTabs: { styleOverrides: { root: { minHeight: 40 }, indicator: { height: 2 } } },
            MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 40, fontSize: 13.5, color: muted, '&.Mui-selected': { color: text } } } },
            MuiSwitch: {
                styleOverrides: {
                    switchBase: { '&.Mui-checked': { color: '#fff' }, '&.Mui-checked + .MuiSwitch-track': { backgroundColor: primary, opacity: 1 } },
                },
            },
            MuiCheckbox: { styleOverrides: { root: { color: faint, '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: primary } } } },
            MuiRadio: { styleOverrides: { root: { color: faint, '&.Mui-checked': { color: primary } } } },
            MuiLinearProgress: { styleOverrides: { root: { borderRadius: 2, backgroundColor: surface3 } } },
            MuiSkeleton: { styleOverrides: { root: { backgroundColor: 'var(--app-surface-3)' } } },
            MuiDivider: { styleOverrides: { root: { borderColor: border } } },
            MuiDrawer: { styleOverrides: { paper: { backgroundImage: 'none' } } },
            MuiStepIcon: { styleOverrides: { root: { '&.Mui-completed': { color: 'var(--tone-good)' }, '&.Mui-active': { color: primary } } } },
            MuiStepLabel: { styleOverrides: { label: { fontSize: 13 } } },
            MuiAvatar: { styleOverrides: { root: { fontWeight: 600, fontSize: 13, backgroundColor: surface3, color: text2 } } },
            MuiBreadcrumbs: { styleOverrides: { li: { fontSize: 13 } } },
            MuiAccordion: { defaultProps: { elevation: 0, disableGutters: true }, styleOverrides: { root: { border: `1px solid ${border}`, '&:before': { display: 'none' } } } },
            MuiBadge: { styleOverrides: { badge: { fontWeight: 600, fontSize: 10.5 } } },
        },
    });
};
