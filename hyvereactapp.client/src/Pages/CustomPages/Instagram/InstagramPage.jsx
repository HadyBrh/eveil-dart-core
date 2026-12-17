import { Button, TextField } from '@mui/material';
import { ExternalLink } from 'lucide-react';
import HyvePage from '../../HyvePage';
import ImageUploadField from '../../../Components/ui/ImageUploadField';

/*
  Dashboard → Store → Instagram
  The squares in "From the workshop" on the shop's home page (up to 8 are shown).
  For each one: upload the post's photo and paste the post's link (Instagram → ⋯ → Copy link).
  The strip stays hidden until at least one post is added and switched on.
*/

const InstagramForm = ({ formData, setFormData, errors }) => {
    const set = (k) => (e) => setFormData({ ...formData, [k]: e.target.value });
    return (
        <div className="row mb-3">
            <div className="mt-3 col-12">
                <ImageUploadField
                    uploadUrl="/api/InstagramPost/UploadImage" field="imageUrl" label="Photo"
                    help="The same photo as the post. Square photos look best."
                    value={formData.imageUrl || ''} error={errors.imageUrl}
                    onChange={(url) => setFormData({ ...formData, imageUrl: url })}
                />
            </div>
            <div className="mt-3 col-12">
                <TextField fullWidth label="Post link" value={formData.postUrl} onChange={set('postUrl')}
                    placeholder="https://www.instagram.com/p/…" error={!!errors.postUrl}
                    helperText={errors.postUrl || 'On Instagram: open the post → ⋯ → Copy link, then paste it here.'} />
            </div>
            <div className="mt-3 col-sm-12 col-md-8">
                <TextField fullWidth label="Short description (optional)" value={formData.caption} onChange={set('caption')}
                    error={!!errors.caption} helperText={errors.caption || 'Read aloud to blind visitors, e.g. "Walnut bowl on the workbench".'}
                    slotProps={{ htmlInput: { maxLength: 300 } }} />
            </div>
            <div className="mt-3 col-sm-12 col-md-4">
                <TextField fullWidth type="number" label="Order" value={formData.sortOrder} onChange={set('sortOrder')}
                    error={!!errors.sortOrder} helperText={errors.sortOrder || 'Lower = shown first'} />
            </div>
        </div>
    );
};

const InstagramConfig = {
    resourceName: 'InstagramPost',
    title: 'INSTAGRAM',
    rowActions: { edit: true, toggle: true, delete: true, restore: false },
    displayName: (row) => row.caption || row.postUrl,
    initialForm: { imageUrl: '', postUrl: '', caption: '', sortOrder: 0 },
    initialFilter: {},
    hideFilter: true,
    apiEndpoints: {
        getPaged: '/api/InstagramPost/GetPaged',
        create: '/api/InstagramPost/Add',
        update: '/api/InstagramPost/Update',
        delete: '/api/InstagramPost/Delete',
        enableDisable: '/api/InstagramPost/EnableDisable',
        base: '/api/InstagramPost',
    },
    headerActions: () => (
        <Button variant="outlined" startIcon={<ExternalLink size={16} />} href="/" target="_blank" rel="noopener noreferrer">View shop</Button>
    ),
    columns: () => [
        {
            id: 'imageUrl', label: 'Photo', minWidth: 72,
            render: (row) => <img src={row.imageUrl?.replace(/\.webp$/, '-sm.webp')} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6 }} />,
        },
        { id: 'caption', label: 'Description', render: (row) => row.caption || <span style={{ opacity: 0.5 }}>—</span> },
        { id: 'postUrl', label: 'Post', render: (row) => <a href={row.postUrl} target="_blank" rel="noopener noreferrer">Open on Instagram</a> },
        { id: 'sortOrder', label: 'Order' },
        { id: 'actions', label: 'Actions', minWidth: 160 },
    ],
    validateForm: (f) => {
        const errors = {};
        if (!f.imageUrl) errors.imageUrl = 'Upload the post\'s photo.';
        if (!/^https:\/\/(www\.)?instagram\.com\//.test(f.postUrl?.trim() || '')) errors.postUrl = 'Paste the post\'s link, e.g. https://www.instagram.com/p/…';
        return errors;
    },
    transformSubmitData: (f) => ({ ...f, postUrl: f.postUrl.trim(), sortOrder: Number(f.sortOrder) || 0 }),
    transformEditData: (item) => ({ id: item.id, imageUrl: item.imageUrl, postUrl: item.postUrl, caption: item.caption || '', sortOrder: item.sortOrder }),
    getPagedPayload: (f, pageNumber, pageSize) => ({ pageNumber, pageSize }),
    formStructure: InstagramForm,
    filterStructure: () => null,
};

const InstagramPage = () => <HyvePage config={InstagramConfig} />;

export default InstagramPage;
