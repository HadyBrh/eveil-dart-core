import { Box } from '@mui/material';

/*
  StatusChip — soft, dot-prefixed status pill (cleaner than a solid MUI Chip).
  color: success | warning | error | info | default | primary | secondary
*/
export default function StatusChip({ label, color = 'default', size = 'small', dot = true, sx }) {
    return (
        <Box component="span" className={`ui-status ui-status-${color} ui-status-${size}`} sx={sx}>
            {dot && <span className="ui-status-dot" />}
            {label}
        </Box>
    );
}
