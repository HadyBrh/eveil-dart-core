import { useEffect, useState } from 'react';
import axios from 'axios';

/*
  Shop settings from the server (appsettings.json → "Shop"): delivery fee, analytics IDs.
  Loaded once per visit and shared by every page.

    const config = useShopConfig();     // null while loading
    deliveryFeeFor(config, 45)          // → 3 (or 0 when free)
*/
let request = null;
export const loadShopConfig = () => {
    request ??= axios.get('/api/Store/Config').then((r) => r.data).catch(() => {
        request = null;                   // try again next time
        return { deliveryFee: 0, freeDeliveryFrom: 0 };
    });
    return request;
};

export function useShopConfig() {
    const [config, setConfig] = useState(null);
    useEffect(() => {
        let alive = true;
        loadShopConfig().then((c) => alive && setConfig(c));
        return () => { alive = false; };
    }, []);
    return config;
}

// Same rule as the server (ShopOptions.FeeFor). `amount` = items total after any discount.
export const deliveryFeeFor = (config, amount) => {
    const fee = Number(config?.deliveryFee) || 0;
    const freeFrom = Number(config?.freeDeliveryFrom) || 0;
    return fee <= 0 || (freeFrom > 0 && amount >= freeFrom) ? 0 : fee;
};
