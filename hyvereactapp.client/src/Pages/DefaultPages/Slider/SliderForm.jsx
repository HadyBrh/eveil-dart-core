import { TextField, Card, CardContent } from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import SliderItemsSection from './SliderItemsSection';
import { useTranslation } from 'react-i18next';

const SliderForm = ({ formData, setFormData, auxData }) => {
    const { t } = useTranslation();

    if (!formData) return null;

    const positions = auxData?.positions ?? [];
    const platforms = auxData?.platforms ?? [];

    return (
        <>
            <Card sx={{ mb: 2 }}>
                <CardContent>
                    <div className="row">
                        <div className="col-md-4">
                            <TextField
                                fullWidth
                                label={t('NAME')}
                                value={formData.name || ''}
                                onChange={(e) =>
                                    setFormData({ ...formData, name: e.target.value })
                                }
                            />
                        </div>

                        <div className="col-md-4">
                            <Autocomplete
                                options={positions}
                                getOptionLabel={(o) => o?.title ?? ''}
                                value={positions.find(p => p.id === formData.position) || null}
                                isOptionEqualToValue={(opt, val) => opt.id === val.id}
                                onChange={(e, v) =>
                                    setFormData({ ...formData, position: v?.id || null })
                                }
                                renderInput={(params) =>
                                    <TextField {...params} label={t('POSITION')} />
                                }
                            />
                        </div>

                        <div className="col-md-4">
                            <Autocomplete
                                options={platforms}
                                getOptionLabel={(o) => o?.title ?? ''}
                                value={platforms.find(p => p.id === formData.platform) || null}
                                isOptionEqualToValue={(opt, val) => opt.id === val.id}
                                onChange={(e, v) =>
                                    setFormData({ ...formData, platform: v?.id || null })
                                }
                                renderInput={(params) =>
                                    <TextField {...params} label={t('PLATFORM')} />
                                }
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <SliderItemsSection
                formData={formData}
                setFormData={setFormData}
                auxData={auxData}
            />
        </>
    );
};

export default SliderForm;
