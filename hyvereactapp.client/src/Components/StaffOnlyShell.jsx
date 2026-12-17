import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { BRAND } from '../Config/brand';
import { useUser } from '../Context/UserContext';
import { isAdmin } from '../Utilities/roles';
import LoadingBackdrop from './LoadingBackdrop';

/*
  The dashboard area (sidebar layout) is for staff only.
  Customers are sent to their shop account instead — wherever they were heading:
  after signing in (/dashboard), an old /profile link, etc.
*/
export default function StaffOnlyShell({ children }) {
    const { user, loadingUser } = useUser();
    const { pathname } = useLocation();

    // Browser tab title in the dashboard (the shop pages set their own).
    useEffect(() => { document.title = `Dashboard | ${BRAND.appName}`; }, [pathname]);

    if (loadingUser) return <LoadingBackdrop />;
    if (!isAdmin(user)) {
        return <Navigate to={pathname.startsWith('/profile') ? '/account/details' : '/account'} replace />;
    }
    return children;
}
