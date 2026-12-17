import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/*
  The wishlist ("saved for later"): just the product ids, kept in the browser like the cart,
  so it works without an account. The wishlist page asks the server for the latest
  details (price, stock) of those ids.
*/
export const useWishlistStore = create(
    persist(
        (set) => ({
            ids: [],
            toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [id, ...s.ids].slice(0, 100) })),
            remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
        }),
        { name: 'eveil-dart-wishlist' },
    ),
);

export const useIsSaved = (id) => useWishlistStore((s) => s.ids.includes(id));
export const useWishlistCount = () => useWishlistStore((s) => s.ids.length);
