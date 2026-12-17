import { TextField, Typography, Paper } from "@mui/material";
import { useTranslation } from "react-i18next";

const MultiLangEntityGenerator = ({
    entityDefinition,
    languages,
    values,
    onChange,
    errors
}) => {

    const { t } = useTranslation();

    // --- SAFETY CHECKS ---
    if (!entityDefinition) return null;
    if (!entityDefinition.isMultiLanguage) return null;
    if (!entityDefinition.properties || entityDefinition.properties.length === 0) return null;
    if (!languages || !Array.isArray(languages) || languages.length === 0) return null;

    const multiProps = entityDefinition.properties.filter(p => p.isMultiLanguage);

    if (multiProps.length === 0) return null;

    return (
        <div style={{ marginTop: 20 }}>

            {languages.map(lang => (
                <Paper
                    key={lang.id}
                    elevation={2}
                    style={{ padding: 20, marginBottom: 30 }}
                >

                    <Typography variant="h6" gutterBottom>
                        {t(`LANG_${lang.name.toUpperCase()}`)}
                    </Typography>

                    {multiProps.map(prop => {
                        const isTextarea = prop.propertyName.toLowerCase().includes("description");

                        return (
                            <div key={prop.propertyName} style={{ marginTop: 15 }}>
                                <TextField
                                    fullWidth
                                    multiline={isTextarea}
                                    rows={isTextarea ? 4 : 1}
                                    label={t(prop.propertyName.toUpperCase())}
                                    value={values?.[prop.propertyName]?.[lang.id] || ""}
                                    onChange={(e) => {
                                        onChange(prop.propertyName, lang.id, e.target.value);
                                    }}
                                    error={!!errors?.translations?.[prop.propertyName]?.[lang.id]}
                                    helperText={errors?.translations?.[prop.propertyName]?.[lang.id]}
                                />
                            </div>
                        );
                    })}

                </Paper>
            ))}

        </div>
    );
};

export default MultiLangEntityGenerator;
