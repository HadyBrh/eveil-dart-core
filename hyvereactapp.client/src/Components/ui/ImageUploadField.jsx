import { useRef, useState } from 'react';
import { Box, Button, CircularProgress, IconButton, Tooltip, Typography } from '@mui/material';
import { ImagePlus, Trash2 } from 'lucide-react';
import { PostAction } from '../../Services/ApiService';

/*
  A picture box with Upload / Replace / Remove. The file is sent to `uploadUrl` right away
  (the server answers { url }), and onChange(url) is called. Used by Homepage and Instagram.
*/
export default function ImageUploadField({ field, label, help, value, error, onChange, uploadUrl, emptyText = 'No picture yet' }) {
    const input = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');

    const upload = async (file) => {
        if (!file) return;
        setUploading(true);
        setUploadError('');
        const body = new FormData();
        body.append('file', file);
        const res = await PostAction(uploadUrl, body);
        setUploading(false);
        if (res.success) onChange(res.data.url);
        else setUploadError(res.error);
    };

    return (
        <Box sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>{label}</Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1 }}>{help}</Typography>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                <Box sx={{
                    width: 220, height: 130, borderRadius: 1, overflow: 'hidden', bgcolor: 'action.hover',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', border: 1, borderColor: error ? 'error.main' : 'divider',
                }}>
                    {uploading ? <CircularProgress size={24} />
                        : value ? <img src={value} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            : <Typography variant="caption" sx={{ color: 'text.secondary' }}>{emptyText}</Typography>}
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button variant="outlined" startIcon={<ImagePlus size={16} />} onClick={() => input.current?.click()} disabled={uploading}>
                        {value ? 'Replace' : 'Upload'}
                    </Button>
                    {value && (
                        <Tooltip title="Remove picture">
                            <IconButton onClick={() => onChange('')} aria-label="Remove picture"><Trash2 size={18} /></IconButton>
                        </Tooltip>
                    )}
                </Box>
                <input
                    ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden
                    onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }}
                    aria-label={label} name={field}
                />
            </Box>
            {(uploadError || error) && <Typography variant="caption" sx={{ color: 'error.main' }}>{uploadError || error}</Typography>}
        </Box>
    );
}
