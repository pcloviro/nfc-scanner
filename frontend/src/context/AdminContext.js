import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, TOKEN_KEY } from "@/lib/api";

const AdminCtx = createContext(null);

export function AdminProvider({ children }) {
  const [isAdmin, setIsAdmin] = useState(!!localStorage.getItem(TOKEN_KEY));
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    const off = () => setIsAdmin(false);
    window.addEventListener("admin-logout", off);
    if (localStorage.getItem(TOKEN_KEY)) api.get("/auth/me").catch(() => {});
    return () => window.removeEventListener("admin-logout", off);
  }, []);

  const login = useCallback(async (password) => {
    const { data } = await api.post("/auth/login", { password });
    localStorage.setItem(TOKEN_KEY, data.token);
    setIsAdmin(true);
  }, []);

  const setToken = useCallback((t) => localStorage.setItem(TOKEN_KEY, t), []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setIsAdmin(false);
  }, []);

  return (
    <AdminCtx.Provider value={{ isAdmin, login, logout, setToken, loginOpen, setLoginOpen }}>
      {children}
    </AdminCtx.Provider>
  );
}

export const useAdmin = () => useContext(AdminCtx);
