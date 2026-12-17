/* eslint-disable no-unreachable */
import dayjs from 'dayjs';
import 'dayjs/locale/en';
import { GetAction } from '../../../Services/ApiService';
import SliderForm from './SliderForm';
import SliderFilter from './SliderFilter';
import { getServerImageUrl } from '../../../Utilities/URLUtility';

export const SliderConfig = {
    resourceName: 'Slider',
    initialForm: {
        id: null,
        name: '',
        position: null,
        platform: null,
        items: []
    },
    initialFilter: {
        search: '',
    },
    apiEndpoints: {
        getPaged: '/api/Slider/GetPaged',
        create: '/api/Slider/Add',
        update: '/api/Slider/Update',
        delete: '/api/Slider/Delete',
        restore: '/api/Slider/Restore',
        enableDisable: '/api/Slider/EnableDisable',
        base: '/api/Slider'
    },
    getFormData: async () => {
        const response = await GetAction('/api/Slider/GetFormData');
        return {
            languages: response.data.languages,
            entityDefinition: response.data.entityDefinition,
            platforms: response.platforms,
            positions: response.positions,
            actionTypes: response.actionTypes,
            itemTypes: response.itemTypes,
        };
    },
    columns: (t) => [
        { id: 'name', label: t('NAME'), minWidth: 100 },
        { id: 'position', label: t('POSITION'), minWidth: 100 },
        { id: 'platform', label: t('PLATFORM'), minWidth: 100 },
        //{ id: 'countryName', label: 'Country', render: (row) => row.country?.name || '-', minWidth: 100 },
        {
            id: 'actions',
            label: t('ACTIONS'),
            minWidth: 200
        }
    ],
    validateForm: (formData, auxData, t) => {
        const errors = {};

        if (!formData.name?.trim()) {
            errors.name = t('ERR_FIELD_REQUIRED', { field: t('NAME') });
        }

        if (!formData.position) {
            errors.position = t('ERR_FIELD_REQUIRED', { field: t('POSITION') });
        }

        if (!formData.platform) {
            errors.platform = t('ERR_FIELD_REQUIRED', { field: t('PLATFORM') });
        }

        const activeItems = (formData.items || []).filter(i => !i.isDeleted);
        if (activeItems.length === 0) {
            errors.items = t('ERR_AT_LEAST_ONE_SLIDE');
        }

        return errors;
    },
    transformSubmitData: (formData) => {
        const fd = new FormData();

        // -----------------------
        // Slider main fields
        // -----------------------
        if (formData.id) fd.append('Id', formData.id);

        fd.append('Name', formData.name);
        fd.append('Position', formData.position);
        fd.append('Platform', formData.platform);

        // -----------------------
        // Slider Items
        // -----------------------
        (formData.items || [])
            .filter(i => !i.isDeleted)
            .forEach((item, index) => {

                if (item.id) {
                    fd.append(`Items[${index}].Id`, item.id);
                }

                fd.append(`Items[${index}].Title`, item.title ?? '');
                fd.append(`Items[${index}].SubTitle`, item.subTitle ?? '');
                fd.append(`Items[${index}].ButtonText`, item.buttonText ?? '');
                fd.append(`Items[${index}].SliderActionDefinitionId`, item.sliderActionDefinitionId ?? '');
                fd.append(`Items[${index}].ActionEntityId`, item.actionEntityId ?? '');
                fd.append(`Items[${index}].ActionUrl`, item.actionUrl ?? '');
                fd.append(`Items[${index}].ItemType`, item.itemType);
                fd.append(`Items[${index}].Index`, item.index ?? index);
                fd.append(`Items[${index}].IsDeleted`, false);

                // -----------------------
                // Ad dates
                // -----------------------
                if (item.itemType === 'Ad') {
                    if (item.startDate)
                        fd.append(`Items[${index}].StartDate`, item.startDate);
                    if (item.endDate)
                        fd.append(`Items[${index}].EndDate`, item.endDate);
                }

                // -----------------------
                // Image file
                // -----------------------
                if (item.image instanceof File) {
                    fd.append(`Items[${index}].ImageFile`, item.image);
                }

                // =======================
                // TRANSLATIONS
                // =======================
                if (item.translations) {
                    Object.keys(item.translations).forEach(propertyName => {
                        const langValues = item.translations[propertyName];

                        Object.keys(langValues).forEach(langId => {
                            const value = langValues[langId];

                            if (value !== null && value !== undefined) {
                                fd.append(
                                    `Items[${index}].Translations[${propertyName}][${langId}]`,
                                    value
                                );
                            }
                        });
                    });
                }
            });

        return fd;
    },
    transformEditData: (item) => ({
        id: item.id,
        name: item.name,
        position: item.position,
        platform: item.platform,
        items: (item.items || []).map((it, index) => ({
            id: it.id,
            title: it.title,
            subTitle: it.subTitle,
            buttonText: it.buttonText,
            sliderActionDefinitionId: it.sliderActionDefinitionId,
            actionEntityId: it.actionEntityId,
            actionUrl: it.actionUrl,
            itemType: it.itemType,
            startDate: it.startDate ? dayjs(it.startDate) : null,
            endDate: it.endDate ? dayjs(it.endDate) : null,
            index: it.index ?? index,
            isDeleted: it.isDeleted ?? false,
            translations: it.translations || {},

            // UI-only fields
            image: null,           // file will be re-uploaded only if changed
            imageUrl: getServerImageUrl(it.image),    // existing image URL from backend
            _tempId: crypto.randomUUID()
        }))
    }),
    getPagedPayload: (filterData, pageNumber, pageSize) => {
        const payload = {
            pageNumber,
            pageSize,
            search: filterData.search,
        };

        return payload;
    },
    formStructure: SliderForm,
    filterStructure: SliderFilter,
};