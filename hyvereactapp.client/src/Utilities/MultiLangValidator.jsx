export function validateMultiLangField({
    formData,
    fieldName,         // e.g. "Name"
    fieldKey,          // e.g. "name"
    humanLabel,        // e.g. t("NAME")
    isMulti,
    hasLanguages,
    languages,
    errorsObject,
    t                  // translator
}) {
    if (isMulti && hasLanguages) {
        const translations = formData.translations?.[fieldName] || {};

        languages.forEach(lang => {
            const val = translations[lang.id];
            if (!val || val.trim() === "") {
                if (!errorsObject.translations) errorsObject.translations = {};
                if (!errorsObject.translations[fieldName]) { errorsObject.translations[fieldName] = {}; }
                errorsObject.translations[fieldName][lang.id] = t("ERR_FIELD_REQUIRED_LANG", { lang: t(`LANG_${lang.name.toUpperCase()}`), field: t(humanLabel.toUpperCase()) });
            }
        });
    } else {
        const value = formData[fieldKey];
        if (!value || value.trim() === "") {
            errorsObject[fieldKey] = t("ERR_FIELD_REQUIRED", { field: t(humanLabel.toUpperCase()) });
        }
    }
}
