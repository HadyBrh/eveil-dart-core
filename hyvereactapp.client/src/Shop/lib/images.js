/*
  Every uploaded photo is saved twice (see ImageOptimizer.cs on the server):
      /uploads/products/ab12….webp      — big, for the product page
      /uploads/products/ab12…-sm.webp   — small, for grids and thumbnails
  small(url) gives the small one. Pictures from elsewhere are returned unchanged.
*/
export const small = (url) =>
    typeof url === 'string' && /^\/uploads\/[a-z]+\/[a-f0-9]{32}\.webp$/.test(url) ? url.replace(/\.webp$/, '-sm.webp') : url;
