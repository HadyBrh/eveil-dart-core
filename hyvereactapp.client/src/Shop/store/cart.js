import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/*
  The cart, shared by every shop page (zustand = a tiny global "store").
  `persist` saves it in the browser (localStorage), so it survives a page refresh.

  One cart line:
    { key, productId, variantId, colorId, slug, name, price, image, variantLabel, colorLabel, quantity }

  `key` = product + option + color, so "Bowl / Small / Walnut" and "Bowl / Large / Walnut"
  are separate lines, while adding the same one twice just raises its quantity.
  `price` is only for showing — the server recalculates every price at checkout.
*/
export const cartKey = (productId, variantId, colorId) => `${productId}::${variantId || '-'}::${colorId || '-'}`;

export const useCartStore = create(
    persist(
        (set) => ({
            items: [],

            addItem: (item, quantity = 1) =>
                set((state) => {
                    const existing = state.items.find((i) => i.key === item.key);
                    if (existing) {
                        return { items: state.items.map((i) => (i.key === item.key ? { ...i, quantity: i.quantity + quantity } : i)) };
                    }
                    return { items: [...state.items, { ...item, quantity }] };
                }),

            removeItem: (key) => set((state) => ({ items: state.items.filter((i) => i.key !== key) })),

            updateQuantity: (key, quantity) =>
                set((state) => ({
                    items: quantity <= 0
                        ? state.items.filter((i) => i.key !== key)
                        : state.items.map((i) => (i.key === key ? { ...i, quantity } : i)),
                })),

            clear: () => set({ items: [] }),
        }),
        { name: 'eveil-dart-cart' },
    ),
);

// Cart total for showing (the server recalculates the real one)
export const cartSubtotal = (items) => items.reduce((sum, i) => sum + i.price * i.quantity, 0);

// Total number of pieces in the cart (for the badge on the bag icon)
export const useCartCount = () => useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
