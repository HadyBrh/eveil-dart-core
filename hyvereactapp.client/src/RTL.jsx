import createCache from "@emotion/cache";
import rtlPlugin from "stylis-plugin-rtl";

// Two style caches, created once at module level (rebuilding a cache on every render would
// re-inject all MUI styles each time):
//  • "css"     — left-to-right; the key Emotion uses by default, so class names stay the same;
//  • "mui-rtl" — right-to-left (Arabic): the RTL plugin mirrors left/right, margins, paddings…
// AppWrapper always renders one CacheProvider and only swaps the cache it gets, so switching
// language keeps the app mounted; styles already made for a language are reused coming back.
//
// Only the RTL plugin is used: the standalone `stylis` prefixer is a different
// version from the one bundled in Emotion and crashes on `::placeholder` rules
// ("Cannot read properties of undefined (reading 'push')"). Modern browsers do
// not need vendor prefixes, so dropping it is safe.
const cacheLtr = createCache({ key: "css" });
const cacheRtl = createCache({
    key: "mui-rtl",
    stylisPlugins: [rtlPlugin],
});

export const cacheFor = (isRTL) => (isRTL ? cacheRtl : cacheLtr);
