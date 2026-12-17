import React from 'react';
import { Navigate } from 'react-router-dom';
import { useUser } from '../Context/UserContext';
import { hasAnyRole } from '../Utilities/roles';
import LoadingBackdrop from './LoadingBackdrop';

// Guards a route by role. Assumes the caller already ensured authentication
// (it lives inside <PrivateRoute>). Users lacking an allowed role are bounced to
// `redirectTo` (their own dashboard) instead of seeing an admin page shell.
export default function RoleRoute({ allow, children, redirectTo = '/dashboard' }) {
    const { user, loadingUser } = useUser();

    if (loadingUser) return <LoadingBackdrop />;
    if (!hasAnyRole(user, allow)) return <Navigate to={redirectTo} replace />;

    return children;
}
