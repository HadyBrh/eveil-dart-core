import React, { createContext, useContext, useEffect, useState } from "react";
import { GetLoggedInUser } from "../Services/ApiService";

const UserContext = createContext();

export function UserProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loadingUser, setLoadingUser] = useState(true);

    async function refreshUser() {
        setLoadingUser(true);
        const u = await GetLoggedInUser();
        setUser(u);
        setLoadingUser(false);
    }

    // Signed out → forget the account at once (otherwise the next person to sign in on this
    // browser would briefly be treated as the previous one, e.g. an admin).
    function clearUser() {
        setUser(null);
        try { localStorage.removeItem('user'); } catch { /* ignore */ }
    }

    useEffect(() => {
        refreshUser();
    }, []);

    return (
        <UserContext.Provider value={{ user, loadingUser, refreshUser, clearUser }}>
            {children}
        </UserContext.Provider>
    );
}

export function useUser() {
    return useContext(UserContext);
}
