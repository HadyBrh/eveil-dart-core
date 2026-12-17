import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Button,
    FormControl,
    FormHelperText,
} from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import { useEffect, useState } from 'react';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { styled } from '@mui/material/styles';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { PostAction } from '../../../Services/ApiService';
import { useSnackbar } from '../../../Components/SnackbarProvider';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import MultiLangEntityGenerator from '../../../Components/MultiLangEntityGenerator';

const VisuallyHiddenInput = styled('input')({
    clip: 'rect(0 0 0 0)',
    clipPath: 'inset(50%)',
    height: 1,
    overflow: 'hidden',
    position: 'absolute',
    bottom: 0,
    left: 0,
    whiteSpace: 'nowrap',
    width: 1,
});

const emptyItem = {
    title: '',
    subTitle: '',
    image: null,
    imageUrl: null,
    buttonText: '',
    sliderActionDefinitionId: null,
    actionEntityId: null,
    actionUrl: '',
    itemType: 0,
    startDate: null,
    endDate: null,
    order: 0,
    isDeleted: false
};

const SliderItemDialog = ({
    open,
    item,
    onClose,
    onSave,
    actionTypes = [],
    itemTypes = [],
    entityDefinition = [],
    languages = [],
}) => {
    const { t } = useTranslation();
    const { showMessage } = useSnackbar();

    const [data, setData] = useState(emptyItem);
    const [errors, setErrors] = useState({});
    const [entityOptions, setEntityOptions] = useState([]);

    const isMulti = (propName) => {
        const propIsMulti = entityDefinition?.properties?.some(p => p.propertyName === propName && p.isMultiLanguage);
        return propIsMulti;
    };

    // -----------------------------
    // Init / Edit
    // -----------------------------
    useEffect(() => {
        setData(item ? item : emptyItem);
        setErrors({});
    }, [item, open]);

    // -----------------------------
    // Selected Action Definition
    // -----------------------------
    const selectedAction = actionTypes.find(a => a.id === data.sliderActionDefinitionId);

    // -----------------------------
    // Load entity items dynamically
    // -----------------------------
    useEffect(() => {
        if (!selectedAction?.data?.requiresEntity || !selectedAction?.data?.targetEntity) {
            setEntityOptions([]);
            return;
        }

        let cancelled = false;

        const loadEntityData = async () => {
            try {
                const res = await PostAction("/api/Slider/GetEntityData", {
                    Data1: selectedAction.data.targetEntity
                });

                if (cancelled) return;

                if (!res?.success) {
                    showMessage(res?.error || 'Failed to load entity data', 'error');
                    return;
                }

                setEntityOptions(res.data || []);
            } catch (err) {
                if (!cancelled) {
                    showMessage('Error loading entity data: ' + err.message, 'error');
                }
            }
        };

        loadEntityData();

        return () => {
            cancelled = true;
        };
    }, [selectedAction?.id]);


    // -----------------------------
    // Image handler
    // -----------------------------
    const handleImageChange = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setData({
            ...data,
            image: file,
            imageUrl: URL.createObjectURL(file)
        });
    };

    // -----------------------------
    // Save validation
    // -----------------------------
    const handleSave = () => {
        const newErrors = {};

        const isAddMode = !item;

        if (isAddMode && !data.image) {
            newErrors.image = t('ERR_FIELD_REQUIRED', { field: t('IMAGE') });
        }

        if (!data.itemType) {
            newErrors.itemType = t('ERR_FIELD_REQUIRED', { field: t('ITEM_TYPE') });
        }

        if (!data.sliderActionDefinitionId) {
            newErrors.sliderActionDefinitionId = t('ERR_FIELD_REQUIRED', {
                field: t('ACTION_TYPE')
            });
        }

        if (selectedAction?.data?.requiresEntity && !data.actionEntityId) {
            newErrors.actionEntityId = t('ERR_SELECT_ENTITY');
        }

        if (selectedAction?.data?.requiresUrl && !data.actionUrl?.trim()) {
            newErrors.actionUrl = t('ERR_URL_REQUIRED');
        }

        if (data.itemType === 'Ad') {
            if (!data.startDate) {
                newErrors.startDate = t('ERR_FIELD_REQUIRED', { field: t('START_DATE') });
            }

            if (!data.endDate) {
                newErrors.endDate = t('ERR_FIELD_REQUIRED', { field: t('END_DATE') });
            }

            // ❗ Start must be BEFORE end
            if (
                data.startDate &&
                data.endDate &&
                !dayjs(data.startDate).isBefore(dayjs(data.endDate))
            ) {
                newErrors.endDate = t('ERR_DATE_RANGE_INVALID');
            }
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setErrors({});
        onSave(data);
    };


    return (
        <Dialog open={open} fullWidth maxWidth="md">
            <DialogTitle>
                {item ? t("EDIT") : t("ADD")} {t("SLIDE")}
            </DialogTitle>

            <DialogContent dividers>
                <div className="row">

                    {/* Image */}
                    <div className="col-12 mt-3">
                        <FormControl fullWidth error={!!errors.image}>
                            <div className="d-flex align-items-center">
                                <div
                                    style={{
                                        width: 60,
                                        height: 60,
                                        background: '#eee',
                                        backgroundImage: data.imageUrl
                                            ? `url(${data.imageUrl})`
                                            : 'none',
                                        backgroundSize: 'cover',
                                        backgroundPosition: 'center',
                                        border: errors.image ? '2px solid #d32f2f' : '1px solid #ccc',
                                        marginRight: 10
                                    }}
                                />
                                <Button
                                    component="label"
                                    variant="contained"
                                    startIcon={<CloudUploadIcon />}
                                >
                                    {t('UPLOAD_IMAGE')}
                                    <VisuallyHiddenInput
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => {
                                            handleImageChange(e);
                                            setErrors(prev => ({ ...prev, image: null }));
                                        }}
                                    />
                                </Button>
                            </div>

                            {errors.image && (
                                <FormHelperText>{errors.image}</FormHelperText>
                            )}
                        </FormControl>
                    </div>

                    {/* Title */}
                    {!isMulti("Title") && (
                        <div className="col-12 mt-3">
                            <TextField
                                fullWidth
                                label={t('TITLE')}
                                value={data.title}
                                onChange={(e) => {
                                    setData({ ...data, title: e.target.value });
                                    setErrors(prev => ({ ...prev, title: null }));
                                }}
                                error={!!errors.title}
                                helperText={errors.title}
                            />
                        </div>
                    )}

                    {/* Subtitle */}
                    {!isMulti("SubTitle") && (
                        <div className="col-md-6 mt-3">
                            <TextField
                                fullWidth
                                label={t('SUBTITLE')}
                                value={data.subTitle}
                                onChange={(e) =>
                                    setData({ ...data, subTitle: e.target.value })
                                }
                            />
                        </div>
                   )}

                    {/* Button Text */}
                    {!isMulti("ButtonText") && (
                        <div className="col-md-6 mt-3">
                            <TextField
                                fullWidth
                                label={`${t('BUTTONTEXT')} (${t('OPTIONAL')})`}
                                value={data.buttonText}
                                onChange={(e) =>
                                    setData({ ...data, buttonText: e.target.value })
                                }
                            />
                        </div>
                    )}

                    <MultiLangEntityGenerator
                        entityDefinition={entityDefinition}
                        languages={languages}
                        values={data.translations}
                        onChange={(propertyName, langId, text) => {
                            setData({
                                ...data,
                                translations: {
                                    ...data.translations,
                                    [propertyName]: {
                                        ...(data.translations?.[propertyName] || {}),
                                        [langId]: text
                                    }
                                }
                            });
                        }}
                    />

                    {/* Item Type */}
                    <div className="col-12 mt-3">
                        <FormControl fullWidth error={!!errors.itemType}>
                            <Autocomplete
                                options={itemTypes}
                                getOptionLabel={(o) => o?.title ?? ''}
                                value={itemTypes.find(x => x.id === data.itemType) || null}
                                onChange={(e, v) => {
                                    setData({ ...data, itemType: v?.id ?? 0 });
                                    setErrors(prev => ({ ...prev, itemType: null }));
                                }}
                                renderInput={(params) =>
                                    <TextField {...params} label={t('ITEM_TYPE')} error={!!errors.itemType} />
                                }
                            />
                            {errors.itemType && <FormHelperText>{errors.itemType}</FormHelperText>}
                        </FormControl>

                    </div>

                    {/* Ad Dates */}
                    {data.itemType === 'Ad' && (
                        <div className='row'>
                            <div className="col-6 mt-3">
                                <LocalizationProvider dateAdapter={AdapterDayjs}>
                                    <DatePicker
                                        format="DD/MM/YYYY"
                                        label={t('START_DATE')}
                                        value={data.startDate}
                                        onChange={(date) => {
                                            setData({ ...data, startDate: date });
                                            setErrors(prev => ({ ...prev, startDate: null }));
                                        }}
                                        slotProps={{
                                            textField: {
                                                fullWidth: true,
                                                error: !!errors.startDate,
                                                helperText: errors.startDate
                                            }
                                        }}
                                    />
                                </LocalizationProvider>
                            </div>

                            <div className="col-6 mt-3">
                                <LocalizationProvider dateAdapter={AdapterDayjs}>
                                    <DatePicker
                                        format="DD/MM/YYYY"
                                        label={t('END_DATE')}
                                        value={data.endDate}
                                        onChange={(date) => {
                                            setData({ ...data, endDate: date });
                                            setErrors(prev => ({ ...prev, endDate: null }));
                                        }}
                                        slotProps={{
                                            textField: {
                                                fullWidth: true,
                                                error: !!errors.endDate,
                                                helperText: errors.endDate
                                            }
                                        }}
                                    />
                                </LocalizationProvider>
                            </div>
                        </div>
                    )}

                    {/* Action Type */}
                    <div className="col-md-6 mt-3">
                        <FormControl fullWidth error={!!errors.sliderActionDefinitionId}>
                            <Autocomplete
                                options={actionTypes}
                                getOptionLabel={(o) => o?.name ?? ''}
                                value={
                                    actionTypes.find(
                                        x => x.id === data.sliderActionDefinitionId
                                    ) || null
                                }
                                onChange={(e, v) =>
                                    setData({
                                        ...data,
                                        sliderActionDefinitionId: v?.id,
                                        actionEntityId: undefined,
                                        actionUrl: ''
                                    })
                                }
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        label={t('ACTION_TYPE')}
                                        error={!!errors.sliderActionDefinitionId}
                                        helperText={errors.sliderActionDefinitionId} // ✅ ONLY HERE
                                    />
                                )}
                            />
                        </FormControl>
                    </div>


                    {/* Entity Picker */}
                    {selectedAction?.data?.requiresEntity && (
                        <div className="col-md-6 mt-3">
                            <FormControl fullWidth error={!!errors.actionEntityId}>
                                <Autocomplete
                                    options={entityOptions}
                                    getOptionLabel={(o) => o?.name || o?.title || ''}
                                    value={entityOptions.find(x => x.id === data.actionEntityId) || null}
                                    onChange={(e, v) => {
                                        setData({ ...data, actionEntityId: v?.id ?? null });
                                        setErrors(prev => ({ ...prev, actionEntityId: null }));
                                    }}
                                    renderInput={(params) =>
                                        <TextField {...params} label={t('SELECT')} error={!!errors.actionEntityId} />
                                    }
                                />
                                {errors.actionEntityId && <FormHelperText>{errors.actionEntityId}</FormHelperText>}
                            </FormControl>

                        </div>
                    )}

                    {/* URL Input */}
                    {selectedAction?.data?.requiresUrl && (
                        <div className="col-md-6 mt-3">
                            <TextField
                                fullWidth
                                label={t('EXTERNAL_URL')}
                                value={data.actionUrl}
                                onChange={(e) => {
                                    setData({ ...data, actionUrl: e.target.value });
                                    setErrors(prev => ({ ...prev, actionUrl: null }));
                                }}
                                error={!!errors.actionUrl}
                                helperText={errors.actionUrl}
                            />
                        </div>
                    )}

                </div>
            </DialogContent>

            <DialogActions>
                <Button onClick={onClose}>{t('CANCEL')}</Button>
                <Button variant="contained" onClick={handleSave}>
                    {t('SAVE')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default SliderItemDialog;
