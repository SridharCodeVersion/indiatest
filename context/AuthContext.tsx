import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiRequest } from "@/lib/query-client";
import { loadToken, saveToken, clearToken } from "@/lib/auth-storage";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  completedTrades: number;
  successRate: number;
  trustScore: string;
  rating: number;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message: string }>;
  register: (username: string, email: string, password: string) => Promise<{ success: boolean; message: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initAuth();
  }, []);

  const initAuth = async () => {
    try {
      const token = await loadToken();
      if (!token) {
        setIsLoading(false);
        return;
      }
      const res = await apiRequest("GET", "/api/auth/me");
      const data = await res.json();
      setUser(data.user);
    } catch {
      await clearToken();
    } finally {
      setIsLoading(false);
    }
  };

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await apiRequest("POST", "/api/auth/login", { email, password });
      const data = await res.json();
      await saveToken(data.token);
      setUser(data.user);
      return { success: true, message: "Welcome back, " + data.user.username + "!" };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Login failed";
      return { success: false, message: msg };
    }
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    try {
      const res = await apiRequest("POST", "/api/auth/register", { username, email, password });
      const data = await res.json();
      await saveToken(data.token);
      setUser(data.user);
      return { success: true, message: "Account created! Welcome, " + data.user.username + "!" };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message.replace(/^\d+: /, "") : "Registration failed";
      return { success: false, message: msg };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest("POST", "/api/auth/logout");
    } catch {}
    await clearToken();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest("GET", "/api/auth/me");
      const data = await res.json();
      setUser(data.user);
    } catch {}
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
