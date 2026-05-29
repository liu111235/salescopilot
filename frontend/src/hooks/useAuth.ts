"use client";

import { useState, useCallback, useEffect } from "react";
import { api } from "@/lib/api";

interface User {
  id: string;
  username: string;
  email: string;
  full_name?: string;
  role: string;
  phone?: string;
  is_active: boolean;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = api.getToken();
    if (token) {
      api.get<User>("/api/auth/me")
        .then(setUser)
        .catch(() => api.clearToken())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const { access_token } = await api.post<{ access_token: string; token_type: string }>(
      "/api/auth/login",
      { username, password }
    );
    api.setToken(access_token);
    const me = await api.get<User>("/api/auth/me");
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(() => {
    api.clearToken();
    setUser(null);
  }, []);

  return { user, loading, login, logout, isAuthenticated: !!user };
}
