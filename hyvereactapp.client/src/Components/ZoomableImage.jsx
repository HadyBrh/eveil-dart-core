import { useState } from 'react';
import { Box, Dialog, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

/**
 * A thumbnail image that opens a large, centered view in a modal when clicked.
 * Renders nothing when `src` is empty. Pass `sx` to size/style the thumbnail;
 * on pages that already style the surrounding element (e.g. `.od-thumb img`),
 * you can omit `sx` and the existing CSS applies.
 */
const ZoomableImage = ({ src, alt = '', sx, dialogMaxWidth = 'lg' }) => {
    const [open, setOpen] = useState(false);
    if (!src) return null;

    const openModal = (event) => {
        // Don't let the click bubble to a row/card handler underneath.
        event.stopPropagation();
        setOpen(true);
    };

    return (
        <>
            <Box
                component="img"
                src={src}
                alt={alt}
                loading="lazy"
                onClick={openModal}
                sx={{ cursor: 'zoom-in', display: 'block', ...sx }}
            />

            <Dialog open={open} onClose={() => setOpen(false)} maxWidth={dialogMaxWidth}
                slotProps={{
                    paper: { sx: { bgcolor: 'transparent', boxShadow: 'none', m: 2, overflow: 'visible' } }
                }}>
                <IconButton
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    sx={{
                        position: 'absolute', top: -14, right: -14, zIndex: 1,
                        color: 'common.white', bgcolor: 'rgba(0,0,0,0.6)',
                        '&:hover': { bgcolor: 'rgba(0,0,0,0.8)' },
                    }}
                >
                    <CloseIcon />
                </IconButton>
                <Box
                    component="img"
                    src={src}
                    alt={alt}
                    onClick={() => setOpen(false)}
                    sx={{
                        display: 'block', cursor: 'zoom-out', borderRadius: 1,
                        maxWidth: '90vw', maxHeight: '85vh', width: 'auto', height: 'auto',
                    }}
                />
            </Dialog>
        </>
    );
};

export default ZoomableImage;
