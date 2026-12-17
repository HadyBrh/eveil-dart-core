import { PostAction } from '../Services/ApiService';

// Calls a backend endpoint that returns { fileName, csv } and triggers a file download
// in the browser. Returns true on success. Prepends a UTF-8 BOM so Excel reads Arabic
// and other non-ASCII text correctly.
export const downloadCsv = async (endpoint, body = {}) => {
    const response = await PostAction(endpoint, body);
    if (!response?.success || !response.data?.csv) return false;

    const blob = new Blob(['﻿' + response.data.csv], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = response.data.fileName || 'export.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
    return true;
};
