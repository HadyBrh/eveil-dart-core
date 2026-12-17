// Address of a file the server stores (e.g. "/uploads/logo.png").
// Same address as the page ("/uploads/…"): the live server serves the app and the files together,
// and in development Vite forwards /uploads to the server (vite.config.js). This avoids a hard-coded
// server address (wrong port, http image on an https page = blocked by the browser).
export const getServerImageUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:')) return path;
    return encodeURI(path.startsWith('/') ? path : `/${path}`);
};
