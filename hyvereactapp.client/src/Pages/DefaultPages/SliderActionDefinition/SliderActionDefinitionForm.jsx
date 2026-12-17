/* eslint-disable react-hooks/exhaustive-deps */
import {
    TextField,
    FormControl,
    CardContent,
    Card,
    Typography,
    FormControlLabel,
    FormHelperText,
    Switch,
} from '@mui/material';
import Autocomplete from '../../../Components/ui/Autocomplete';
import { useTranslation } from "react-i18next";

const SliderActionDefinitionForm = ({ formData, setFormData, errors, auxData }) => {
    const { t } = useTranslation();
    // 100% SAFE defaults
    const entities = auxData?.entities ?? [];
    
    return (
        <div className="row mt-3">

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <TextField
                    fullWidth
                    label='Name'
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    error={!!errors.name}
                    helperText={errors.name}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-6 col-lg-4">
                <FormControl fullWidth error={!!errors.entity}>
                    <Autocomplete
                        id="select-entity"
                        options={auxData.entities}
                        getOptionLabel={(option) => option?.entityName ?? ''}
                        value={
                            auxData.entities?.find(
                                e => e.entityName === formData.targetEntity
                            ) || null
                        }
                        onChange={(e, value) => { setFormData({ ...formData, targetEntity: value?.entityName }) }}
                        isOptionEqualToValue={(option, value) =>
                            option?.entityName === value?.entityName
                        }
                        renderOption={(props, option) => (
                            <li {...props}>{option.entityName}</li>
                        )}
                        renderInput={(params) => (
                            <TextField {...params} label={t('ENTITY')} error={!!errors.entity} />
                        )}
                    />
                    {errors.entity && (
                        <FormHelperText>{errors.entity}</FormHelperText>
                    )}
                </FormControl>
            </div>

            <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                <Card sx={{ minWidth: 275 }}>
                    <CardContent>
                        <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                            Entity Required
                        </Typography>
                        <div>

                            <FormControlLabel
                                control={
                                    <Switch checked={!!formData.requiresEntity} onChange={() => setFormData({ ...formData, requiresEntity: !formData.requiresEntity })} name="requiresEntity" />
                                }
                                label={formData.requiresEntity ? 'Enabled' : 'Disabled'} />
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="col-lg-6 col-md-6 col-sm-12 mt-3">
                <Card sx={{ minWidth: 275 }}>
                    <CardContent>
                        <Typography gutterBottom sx={{ color: 'text.secondary', fontSize: 14 }}>
                            URL Required
                        </Typography>
                        <div>

                            <FormControlLabel
                                control={
                                    <Switch checked={!!formData.requiresUrl} onChange={() => setFormData({ ...formData, requiresUrl: !formData.requiresUrl })} name="requiresUrl" />
                                }
                                label={formData.requiresUrl ? 'Enabled' : 'Disabled'} />
                        </div>
                    </CardContent>
                </Card>
            </div>

        </div>
    );
};

export default SliderActionDefinitionForm;
