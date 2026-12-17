import React from "react";
import { IconButton } from "@mui/material";
import {
    FirstPage as FirstPageIcon,
    LastPage as LastPageIcon,
    KeyboardArrowLeft,
    KeyboardArrowRight
} from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

export default function TablePaginationActions(props) {
    const theme = useTheme();
    const { t, i18n } = useTranslation();
    const isRTL = i18n.language === "ar";

    const { count, page, rowsPerPage, onPageChange } = props;

    const handleFirstPageButtonClick = (event) => {
        onPageChange(event, 0);
    };

    const handleBackButtonClick = (event) => {
        onPageChange(event, page - 1);
    };

    const handleNextButtonClick = (event) => {
        onPageChange(event, page + 1);
    };

    const handleLastPageButtonClick = (event) => {
        onPageChange(event, Math.max(0, Math.ceil(count / rowsPerPage) - 1));
    };

    return (
        <div style={{ flexShrink: 0, display: "flex" }}>
            {/* FIRST PAGE */}
            <IconButton
                onClick={handleFirstPageButtonClick}
                disabled={page === 0}
            >
                {isRTL ? <LastPageIcon /> : <FirstPageIcon />}
            </IconButton>

            {/* PREVIOUS */}
            <IconButton
                onClick={handleBackButtonClick}
                disabled={page === 0}
            >
                {isRTL ? <KeyboardArrowRight /> : <KeyboardArrowLeft />}
            </IconButton>

            {/* NEXT */}
            <IconButton
                onClick={handleNextButtonClick}
                disabled={page >= Math.ceil(count / rowsPerPage) - 1}
            >
                {isRTL ? <KeyboardArrowLeft /> : <KeyboardArrowRight />}
            </IconButton>

            {/* LAST PAGE */}
            <IconButton
                onClick={handleLastPageButtonClick}
                disabled={page >= Math.ceil(count / rowsPerPage) - 1}
            >
                {isRTL ? <FirstPageIcon /> : <LastPageIcon />}
            </IconButton>
        </div>
    );
}
