// Order statuses → label key + chip color. Shared by the admin Orders page and,
// later, the shop's "Track order" / "My orders" pages.
export const ORDER_STATUSES = {
    Pending: { key: 'ORDER_STATUS_PENDING', color: 'warning' },
    Confirmed: { key: 'ORDER_STATUS_CONFIRMED', color: 'info' },
    Preparing: { key: 'ORDER_STATUS_PREPARING', color: 'info' },
    Shipped: { key: 'ORDER_STATUS_SHIPPED', color: 'primary' },
    Delivered: { key: 'ORDER_STATUS_DELIVERED', color: 'success' },
    Cancelled: { key: 'ORDER_STATUS_CANCELLED', color: 'default' },
};

export const PAYMENT_STATUSES = {
    Unpaid: { key: 'PAYMENT_STATUS_UNPAID', color: 'warning' },
    AwaitingConfirmation: { key: 'PAYMENT_STATUS_AWAITING', color: 'info' },
    Paid: { key: 'PAYMENT_STATUS_PAID', color: 'success' },
    Refunded: { key: 'PAYMENT_STATUS_REFUNDED', color: 'default' },
};

export const PAYMENT_METHODS = {
    CashOnDelivery: 'PAYMENT_METHOD_COD',
    Whish: 'PAYMENT_METHOD_WHISH',
    Omt: 'PAYMENT_METHOD_OMT',
    BankTransfer: 'PAYMENT_METHOD_BANK',
    Card: 'PAYMENT_METHOD_CARD',
};

// Where an order came from (Website = the shop's checkout; the rest are added by staff)
export const ORDER_CHANNELS = {
    Website: 'Website',
    WhatsApp: 'WhatsApp',
    Instagram: 'Instagram',
    InPerson: 'In person',
    Phone: 'Phone call',
    Other: 'Other',
};

export const money = (v) => `$${Number(v || 0).toFixed(2)}`;
