import React, { createContext, useContext, useEffect, useState } from "react";
import { useUser } from "./UserContext";
import { PostAction } from "../Services/ApiService";

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
    const { user, loadingUser } = useUser();
    const [languages, setLanguages] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        const result = await PostAction('/api/App/GetLanguages');
        setLanguages(result.data || []);
        setLoading(false);
    };

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        if (!loadingUser && user) {
            //setLanguages(user.languages || []);
            setLoading(false);
        }
    }, [user, loadingUser]);

    return (
        <LanguageContext.Provider value={{ languages, loading }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguages() {
    return useContext(LanguageContext);
}
