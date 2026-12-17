import { useEffect, useState } from 'react';
import axios from 'axios';
import { translate } from './i18n';

// Calls to the shop's server API (StoreController, Phase 6).
const get = (url, params) => axios.get(url, { params }).then((r) => r.data);

export const storeApi = {
    catalog: () => get('/api/Store/Catalog'),
    products: (params) => get('/api/Store/Products', params),
    product: (slug) => get(`/api/Store/Products/${encodeURIComponent(slug)}`),
    reviews: (slug) => get(`/api/Store/Products/${encodeURIComponent(slug)}/Reviews`),
    applyPromo: (code, subtotal) => axios.post('/api/Store/ApplyPromo', { code, subtotal }).then((r) => r.data),
    myOrders: () => get('/api/Store/MyOrders'),
    trackOrder: (orderNumber, phone) => axios.post('/api/Store/TrackOrder', { orderNumber, phone }).then((r) => r.data),
    placeOrder: (order) => axios.post('/api/Store/PlaceOrder', order).then((r) => r.data),
};

// The server's error → one sentence for the shopper (in Arabic when the shop is in Arabic
// and the sentence is in lib/locales/).
export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') =>
    translate(err?.response?.data?.message || (err?.response ? fallback : "Couldn't reach the server. Check your connection and try again."));

/*
  useApi — load data when a page opens (and again when `key` changes).

    const { data, loading, error } = useApi(() => storeApi.product(slug), slug);

  `error.response.status` is 404 when the server said "not found".
*/
export function useApi(load, key) {
    const [state, setState] = useState({ data: null, loading: true, error: null, key: undefined });

    useEffect(() => {
        let alive = true;                       // ignore answers that arrive after leaving the page
        load()
            .then((data) => alive && setState({ data, loading: false, error: null, key }))
            .catch((error) => alive && setState({ data: null, loading: false, error, key }));
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    // While the new answer for a changed `key` is on its way, report "loading".
    return state.key === key ? state : { data: null, loading: true, error: null };
}
