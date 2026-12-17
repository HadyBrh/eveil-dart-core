import PageHeader from '../../../Components/ui/PageHeader';
import React from 'react';
import {
    Box,
    Card,
    CardContent,
    Divider,
    FormControl,
    ListItemIcon,
    ListItemText,
    MenuItem,
    Select,
    Stack,
    Typography,
} from '@mui/material';
import ReactCountryFlag from 'react-country-flag';
import { useTranslation } from 'react-i18next';
import { useLanguages } from '../../../Context/LanguageContext';
import { Languages as LuLanguages, SlidersHorizontal as LuSlidersHorizontal } from 'lucide-react';

function setCookie(name, value, days) {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${value}; expires=${expires}; path=/`;
}

// A titled preference block: label + description on the left, control on the right.
function SettingRow({ icon, title, description, control }) {
    return (
        <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{
                alignItems: { xs: 'stretch', sm: 'center' },
                justifyContent: "space-between"
            }}>
            <Stack direction="row" spacing={1.5} sx={{
                alignItems: "flex-start"
            }}>
                <Box sx={{ color: 'text.secondary', mt: 0.25 }}>{icon}</Box>
                <Box>
                    <Typography variant="body2" sx={{
                        fontWeight: 500
                    }}>
                        {title}
                    </Typography>
                    <Typography variant="caption" sx={{
                        color: "text.secondary"
                    }}>
                        {description}
                    </Typography>
                </Box>
            </Stack>
            <Box sx={{ minWidth: { sm: 220 } }}>{control}</Box>
        </Stack>
    );
}

export default function PreferencesPage() {
    const { t, i18n } = useTranslation();
    const { languages } = useLanguages();

    const changeLanguage = (lang) => {
        i18n.changeLanguage(lang);
        document.body.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        setCookie('lang', lang, 365);
    };

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 720, mx: 'auto' }}>
            <PageHeader title={t('SETTINGS')} subtitle={t('SETTINGS_SUBTITLE')} icon={<LuSlidersHorizontal />} />

            <Card variant="outlined">
                <CardContent>
                    <Typography variant="subtitle1" gutterBottom sx={{
                        fontWeight: 600
                    }}>
                        {t('GENERAL')}
                    </Typography>
                    <Divider sx={{ mb: 2.5 }} />

                    <Stack spacing={3}>
                        {/* Language */}
                        <SettingRow
                            icon={<LuLanguages />}
                            title={t('LANGUAGE')}
                            description={t('LANGUAGE_DESC')}
                            control={
                                <FormControl size="small" fullWidth>
                                    <Select
                                        value={i18n.language}
                                        onChange={(e) => changeLanguage(e.target.value)}
                                    >
                                        {(languages || []).map((lang) => (
                                            <MenuItem key={lang.id} value={lang.code}>
                                                <Stack direction="row" spacing={1} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <ReactCountryFlag
                                                        countryCode={lang.code === 'ar' ? 'SA' : 'US'}
                                                        svg
                                                        style={{ fontSize: '1.2rem' }}
                                                    />
                                                    <span>{lang.name}</span>
                                                </Stack>
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            }
                        />
                    </Stack>
                </CardContent>
            </Card>
        </Box>
    );
}
