// Central role helpers so routing, navigation and pages all agree on "who is staff".
// Roles come from the server as an array of names on the logged-in user (user.roles).

export const ADMIN_ROLES = ['SuperUser', 'Admin'];
export const STAFF_ROLES = ['SuperUser', 'Admin', 'Customer'];

export const hasAnyRole = (user, roles) =>
    Array.isArray(user?.roles) && user.roles.some((r) => roles.includes(r));

// Admin/SuperUser: full back-office access.
export const isAdmin = (user) => hasAnyRole(user, ADMIN_ROLES);

// A customer is anyone who is NOT staff — they only ever see their own data.
// (Explicit Customer role, or simply a signed-in user without a staff role.)
export const isCustomer = (user) => !hasAnyRole(user, STAFF_ROLES);
