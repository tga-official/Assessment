'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/router';

interface AuthUser { token: string; role: 'admin' | 'student'; username: string; }
interface AuthContextValue {
    user: AuthUser | null;
    login: (token: string, role: 'admin' | 'student', username: string) => void;
    logout: () => void;
    loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
    user: null,
    login: () => { },
    logout: () => { },
    loading: true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        try {
            const stored = localStorage.getItem('tga-user');
            if (stored) setUser(JSON.parse(stored));
        } catch { }
        setLoading(false);
    }, []);

    const login = (token: string, role: 'admin' | 'student', username: string) => {
        const u = { token, role, username };
        setUser(u);
        localStorage.setItem('tga-user', JSON.stringify(u));
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('tga-user');
    };

    return <AuthContext.Provider value={{ user, login, logout, loading }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
