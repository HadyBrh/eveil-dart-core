import { useEffect, useState } from 'react';
import { Box, Button, CircularProgress, FormControlLabel, Switch, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ExternalLink, House, Save } from 'lucide-react';
import ImageUploadField from '../../../Components/ui/ImageUploadField';
import PageHeader from '../../../Components/ui/PageHeader';
import SectionCard from '../../../Components/ui/SectionCard';
import { GetAction, PostAction } from '../../../Services/ApiService';
import { useSnackbar } from '../../../Components/SnackbarProvider';

/*
  Dashboard → Store → Homepage
  Every text and picture of the shop's home page, "Our story" page and footer.
  One form, one Save button. Pictures upload right away (like product photos);
  the shop only changes after Save.
  English / العربية switch: the Arabic shop uses the Arabic texts (empty = English is shown).
  "Arabic version" switch: turns the whole Arabic shop (and its ع button) on or off.
*/

// [field, label, max length, rows (for long texts)]
const SECTIONS = [
    {
        title: 'Top of the home page', hint: 'The big picture with the headline people see first.',
        image: ['heroImageUrl', 'Background picture', 'A wide landscape photo works best (at least 1800 px wide).'],
        fields: [
            ['heroTitle', 'Headline', 120],
            ['heroSubtitle', 'Text under the headline', 300, 2],
            ['heroButtonText', 'Button text', 40],
        ],
    },
    {
        title: 'Product row', hint: 'Shows the products marked "Featured" (or the newest ones).',
        fields: [['featuredTitle', 'Title', 80]],
    },
    {
        title: 'Story block', hint: 'Picture on the left, text on the right. The button opens the "Our story" page.',
        image: ['storyImageUrl', 'Picture', 'A portrait or square photo of the workshop or your hands at work.'],
        fields: [
            ['storyEyebrow', 'Small label above the title', 60],
            ['storyTitle', 'Title', 120],
            ['storyText', 'Text', 1000, 4],
            ['storyButtonText', 'Link text', 40],
        ],
    },
    {
        title: '"Our story" page', hint: 'The page at /about. Leave an empty line between paragraphs.',
        image: ['aboutImageUrl', 'Picture', 'Shown next to the text.'],
        fields: [
            ['aboutTitle', 'Title', 120],
            ['aboutText', 'Text', 6000, 8],
        ],
    },
    {
        title: 'Footer', hint: 'The dark band at the bottom of every shop page.',
        fields: [
            ['footerTagline', 'Tagline under the logo', 200],
            ['newsletterTitle', 'Newsletter title', 80],
            ['newsletterText', 'Newsletter text', 300, 2],
        ],
    },
];

export default function SiteContentPage() {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();
    const [form, setForm] = useState(null);
    const [saved, setSaved] = useState(null);
    const [errors, setErrors] = useState({});
    const [lang, setLang] = useState('en');           // which texts are being edited
    const ar = lang === 'ar';

    useEffect(() => {
        let alive = true;
        GetAction('/api/SiteContent/Get').then((data) => {
            if (!alive || !data) return;
            setForm(data);
            setSaved(data);
        });
        return () => { alive = false; };
    }, []);

    const set = (field, value) => {
        setForm((f) => ({ ...f, [field]: value }));
        setErrors((e) => ({ ...e, [field]: undefined }));
    };
    const dirty = form && saved && JSON.stringify(form) !== JSON.stringify(saved);

    const save = async () => {
        const res = await PostAction('/api/SiteContent/Save', form);
        if (res.success) {
            setSaved(form);
            setErrors({});
            showMessage('Homepage saved — the shop shows the new content now.', 'success');
        } else {
            setErrors(res.fieldErrors || {});
            showMessage(res.error, 'error');
        }
    };

    const saveButton = (
        <Button variant="contained" startIcon={<Save size={16} />} onClick={save} disabled={!dirty}>
            {t('SAVE', 'Save')}
        </Button>
    );

    return (
        <Box>
            <PageHeader
                title={t('HOMEPAGE', 'Homepage')}
                subtitle="The words and pictures on your shop's home page, story page and footer."
                icon={<House />}
                actions={(
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button variant="outlined" startIcon={<ExternalLink size={16} />} href="/" target="_blank" rel="noopener noreferrer">
                            View shop
                        </Button>
                        {saveButton}
                    </Box>
                )}
            />

            {!form ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
            ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 900 }}>
                    <SectionCard title="Arabic version" subtitle="When off, the shop is English only and the ع button is hidden. Your Arabic texts are kept.">
                        <FormControlLabel
                            control={<Switch checked={!form.hideArabic} onChange={(e) => set('hideArabic', !e.target.checked)} />}
                            label={form.hideArabic ? 'Off — English only' : 'On — visitors can switch to العربية'}
                        />
                    </SectionCard>
                    <ToggleButtonGroup exclusive size="small" color="primary" value={lang} onChange={(e, v) => v && setLang(v)} aria-label="Language of the texts">
                        <ToggleButton value="en">English</ToggleButton>
                        <ToggleButton value="ar">العربية</ToggleButton>
                    </ToggleButtonGroup>
                    {SECTIONS.map((s) => (
                        <SectionCard key={s.title} title={s.title} subtitle={s.hint}>
                            {s.image && (
                                <ImageUploadField
                                    uploadUrl="/api/SiteContent/UploadImage" emptyText="No picture — a product photo is used"
                                    field={s.image[0]} label={s.image[1]} help={s.image[2]}
                                    value={form[s.image[0]] || ''} error={errors[s.image[0]]}
                                    onChange={(url) => set(s.image[0], url)}
                                />
                            )}
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                {s.fields.map(([base, label, max, rows]) => {
                                    const field = ar ? `${base}Ar` : base;
                                    return (
                                        <TextField
                                            key={field} fullWidth label={ar ? `${label} (العربية)` : label} name={field}
                                            value={form[field] || ''}
                                            onChange={(e) => set(field, e.target.value)}
                                            multiline={!!rows} minRows={rows}
                                            placeholder={ar ? form[base] || '' : undefined}
                                            slotProps={{ htmlInput: { maxLength: max, dir: ar ? 'rtl' : 'ltr' }, inputLabel: ar ? { shrink: true } : undefined }}
                                            error={!!errors[field]}
                                            helperText={errors[field] || (ar && !form[field] ? 'Empty — the English text is shown on the Arabic shop.' : `${(form[field] || '').length}/${max}`)}
                                        />
                                    );
                                })}
                            </Box>
                        </SectionCard>
                    ))}
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', pb: 4 }}>{saveButton}</Box>
                </Box>
            )}
        </Box>
    );
}
