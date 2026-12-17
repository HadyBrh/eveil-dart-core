import React from 'react';
import { SwipeableDrawer, Box } from '@mui/material';

const Drawer = ({ open, toggleDrawer, children }) => (
    <SwipeableDrawer
        anchor="right"
        open={open}
        onClose={toggleDrawer(false)}
        onOpen={toggleDrawer(true)}
    >
        <Box sx={{ width: 'min(300px, 85vw)', p: 2 }} role="presentation">
            {children}
        </Box>
    </SwipeableDrawer>
);

export default Drawer;
