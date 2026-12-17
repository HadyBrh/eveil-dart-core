import React from 'react';
import { useUser } from '../../Context/UserContext';
import { isAdmin } from '../../Utilities/roles';
import LoadingBackdrop from '../../Components/LoadingBackdrop';
import DashboardPage from './DashboardPage';
import CustomerDashboardPage from './MyAccount/CustomerDashboardPage';

// The /dashboard route renders a different home depending on role:
// staff get the full analytics dashboard, customers get their own self-service overview.
export default function DashboardRouter() {
    const { user, loadingUser } = useUser();

    if (loadingUser) return <LoadingBackdrop />;
    return isAdmin(user) ? <DashboardPage /> : <CustomerDashboardPage />;
}
