import SortableList from '../../../Components/SortableList';
import {
    Card,
    CardContent,
    Button,
    IconButton
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import SliderItemDialog from './SliderItemDialog';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmDialog from '../../../Components/ConfirmDialog';

const SliderItemsSection = ({ formData, setFormData, auxData }) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);

    const setItems = (items) => {
        setFormData({ ...formData, items });
    };

    return (
        <>
            <Card>
                <CardContent>
                    <Button
                        startIcon={<AddIcon />}
                        onClick={() => {
                            setEditingItem(null);
                            setOpen(true);
                        }}
                    >
                        {t('ADD_SLIDE')}
                    </Button>

                    <SortableList
                        items={formData?.items ?? []}
                        setItems={setItems}
                        renderItem={(item, { dragHandle }) => (
                            <div className="d-flex align-items-center justify-content-between mt-3">
                                {/* LEFT */}
                                <div className="d-flex align-items-center">
                                    {dragHandle}

                                    <div
                                        style={{
                                            width: 60,
                                            height: 60,
                                            backgroundColor: '#eee',
                                            backgroundImage: item.imageUrl
                                                ? `url(${item.imageUrl})`
                                                : 'none',
                                            backgroundSize: 'cover',
                                            backgroundPosition: 'center',
                                            borderRadius: 6,
                                            border: '1px solid #ccc',
                                            marginRight: 12
                                        }}
                                    />

                                    <div>
                                        <strong>{item.title}</strong>
                                        <div style={{ fontSize: 13, color: 'var(--app-text-muted)' }}>
                                            {item.subTitle}
                                        </div>
                                    </div>
                                </div>

                                {/* RIGHT */}
                                <div>
                                    <IconButton onClick={() => {
                                        setEditingItem(item);
                                        setOpen(true);
                                    }}>
                                        <EditIcon />
                                    </IconButton>

                                    <IconButton
                                        color="error"
                                        onClick={() => setDeleteItem(item)}
                                    >
                                        <DeleteIcon />
                                    </IconButton>
                                </div>
                            </div>
                        )}
                    />
                </CardContent>
            </Card>

            {open && (
                <SliderItemDialog
                    open={open}
                    item={editingItem}
                    onClose={() => setOpen(false)}
                    onSave={(item) => {
                        const items = [...(formData.items || [])];
                        const idx = items.findIndex(x => x._tempId === item._tempId);

                        if (idx > -1) items[idx] = item;
                        else items.push({
                            ...item,
                            _tempId: crypto.randomUUID(),
                            index: items.length,
                            isDeleted: false
                        });

                        setFormData({ ...formData, items });
                        setOpen(false);
                    }}
                    actionTypes={auxData?.actionTypes}
                    itemTypes={auxData?.itemTypes}
                    entityDefinition={auxData?.entityDefinition}
                    languages={auxData?.languages}
                />
            )}

            <ConfirmDialog
                open={!!deleteItem}
                title={t('CONFIRM_DELETE_TITLE')}
                message={t('CONFIRM_DELETE_DESCRIPTION', {
                    name: deleteItem?.title || t('SLIDE')
                })}
                onClose={() => setDeleteItem(null)}
                onConfirm={() => {
                    setFormData({
                        ...formData,
                        items: formData.items
                            .map(x =>
                                x._tempId === deleteItem._tempId
                                    ? { ...x, isDeleted: true }
                                    : x
                            )
                            .filter(x => !x.isDeleted)
                    });
                    setDeleteItem(null);
                }}
            />

        </>
    );
};

export default SliderItemsSection;
