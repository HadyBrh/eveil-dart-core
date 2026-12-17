import { useState, useEffect } from 'react';
import {
    TextField,
    MenuItem,
    Checkbox,
    Table,
    TableContainer,
    TableHead,
    TableRow,
    TableCell,
    TableBody,
    Paper,
    Typography,
} from '@mui/material';

const LocalizationForm = ({ formData, setFormData, errors, auxData }) => {

    // 100% SAFE defaults
    const entities = auxData?.entities ?? [];

    const [selectedEntity, setSelectedEntity] = useState(null);

    useEffect(() => {
        if (!formData.entityName) {
            setSelectedEntity(null);
            return;
        }

        const entity = entities.find(e => e.entityName === formData.entityName);
        setSelectedEntity(entity || null);

    }, [formData.entityName, entities]);

    const handlePropertyToggle = (propertyName, dataType) => {
        let updated = [...formData.entityPropertyDefinitions];

        const index = updated.findIndex(x => x.propertyName === propertyName);

        if (index === -1) {
            updated.push({
                propertyName,
                propertyDataType: dataType,
                isMultiLanguage: true
            });
        } else {
            updated[index].isMultiLanguage = !updated[index].isMultiLanguage;
        }

        // Check if any property is true
        const entityIsMulti = updated.some(x => x.isMultiLanguage === true);

        setFormData({
            ...formData,
            entityPropertyDefinitions: updated,
            isMultiLanguage: entityIsMulti
        });
    };


    return (
        <div className="row mt-3">

            {/* ========================== ENTITY SELECTOR ========================== */}
            <div className="col-12 mb-3">
                <Typography variant="h6" gutterBottom>
                    Select Entity
                </Typography>

                <TextField
                    select
                    fullWidth
                    label="Entity"
                    value={formData.entityName || ''}
                    onChange={(e) => setFormData({
                        ...formData,
                        entityName: e.target.value,
                        entityPropertyDefinitions: []
                    })}
                >
                    {(entities ?? []).map((e) => (
                        <MenuItem key={e.entityName} value={e.entityName}>
                            {e.entityName}
                        </MenuItem>
                    ))}
                </TextField>
            </div>

            {/* ========================== TABLE NAME INFO ========================== */}
            {selectedEntity && (
                <div className="col-12 mb-4">
                    <Typography variant="body2" color="textSecondary">
                        <strong>Table:</strong> {selectedEntity.tableName}
                    </Typography>
                </div>
            )}

            {/* ========================== PROPERTIES TABLE ========================== */}
            {selectedEntity && (
                <div className="col-12">
                    <Paper elevation={2} style={{ padding: 15 }}>
                        <Typography variant="h6" gutterBottom>
                            Properties (Select those that support Multi-Language)
                        </Typography>

                        <TableContainer>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell><strong>Property</strong></TableCell>
                                    <TableCell><strong>Type</strong></TableCell>
                                    <TableCell align="center"><strong>Multi-Language</strong></TableCell>
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {(selectedEntity?.properties ?? []).map((p) => (
                                    <TableRow key={p.propertyName}>
                                        <TableCell>{p.propertyName}</TableCell>
                                        <TableCell>{p.dataType}</TableCell>
                                        <TableCell align="center">
                                            <Checkbox
                                                checked={formData.entityPropertyDefinitions?.find(x => x.propertyName === p.propertyName)?.isMultiLanguage || false}
                                                onChange={() => handlePropertyToggle(p.propertyName)}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        </TableContainer>
                    </Paper>
                </div>
            )}
        </div>
    );
};

export default LocalizationForm;
