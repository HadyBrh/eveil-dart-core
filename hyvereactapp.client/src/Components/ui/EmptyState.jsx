import { Box, Typography } from '@mui/material';
import { Inbox as LuInbox } from 'lucide-react';

// Friendly "nothing here" block used by tables, lists and cards.
export default function EmptyState({ icon, title, description, action, compact = false }) {
    return (
        <Box className={`ui-empty${compact ? ' compact' : ''}`}>
            <Box className="ui-empty-icon">{icon || <LuInbox />}</Box>
            {title && <Typography variant="subtitle1" sx={{
                fontWeight: 700
            }}>{title}</Typography>}
            {description && (
                <Typography
                    variant="body2"
                    sx={{
                        color: "text.secondary",
                        maxWidth: 380,
                        mx: 'auto'
                    }}>
                    {description}
                </Typography>
            )}
            {action && <Box sx={{ mt: 2 }}>{action}</Box>}
        </Box>
    );
}
