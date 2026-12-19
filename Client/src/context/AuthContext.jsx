import { createContext, useContext, useEffect, useState } from 'react';
import { TOKEN_KEY } from '../api/axiosClient.js';
import {
    fetchCurrentUser,
    loginUser,
    loginWithGoogle,
} from '../api/messApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            const token = localStorage.getItem(TOKEN_KEY);
            if (!token) {
                setAuthLoading(false);
                return;
            }

            try {
                const data = await fetchCurrentUser();
                setUser(data.user);
            } catch {
                localStorage.removeItem(TOKEN_KEY);
                setUser(null);
            } finally {
                setAuthLoading(false);
            }
        };

        initAuth();
    }, []);

    const login = async ({ email, pin }) => {
        const data = await loginUser({ email, pin });
        localStorage.setItem(TOKEN_KEY, data.token);
        setUser(data.user);
        return data.user;
    };

    const googleLogin = async (credential) => {
        const data = await loginWithGoogle(credential);
        localStorage.setItem(TOKEN_KEY, data.token);
        setUser(data.user);
        return data.user;
    };

    const logout = () => {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{ user, authLoading, login, googleLogin, logout }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used inside an AuthProvider');
    }
    return ctx;
}
