import React, { createContext, useEffect, useRef, useState } from "react";
import { apiEnabled, apiLogin, apiRegister } from "../utils/syncApi";

const SESSION_KEY = "stockpro:token";
const SESSION_USER = "stockpro:session";
const API = import.meta.env.VITE_API_URL;

const readSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_USER));
  } catch {
    return null;
  }
};

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => readSession());
  const userRef = useRef(user);

  // userRef always latest user ठेवतो (stale closure टाळण्यासाठी)
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    const refreshRole = async () => {
      const token = sessionStorage.getItem(SESSION_KEY);
      const currentUser = userRef.current;
      if (!token || !currentUser) return;

      try {
        const res = await fetch(`${API}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();

        // Role बदलला असेल तरच update करतो
        if (data.role && data.role !== currentUser.role) {
          const updated = { ...currentUser, role: data.role };
          sessionStorage.setItem(SESSION_USER, JSON.stringify(updated));
          setUser(updated);
        }
      } catch {
        // Server unavailable असेल तर silently ignore
      }
    };

    // 1) App load झाल्यावर लगेच check करतो
    refreshRole();

    // 2) दर 30 seconds ला automatically check करतो
    const interval = setInterval(refreshRole, 30000);

    // 3) User दुसऱ्या tab वरून परत आल्यावर check करतो
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshRole();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Cleanup
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const register = async ({ name, email, password }) => {
    if (apiEnabled) {
      try {
        const data = await apiRegister({ name, email, password });
        sessionStorage.setItem(SESSION_KEY, data.token);
        const session = { name: data.name, email: data.email, role: data.role };
        sessionStorage.setItem(SESSION_USER, JSON.stringify(session));
        setUser(session);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }
    return { ok: false, error: "Server not available." };
  };

  const login = async ({ email, password }) => {
    if (apiEnabled) {
      try {
        const data = await apiLogin({ email, password });
        sessionStorage.setItem(SESSION_KEY, data.token);
        const session = { name: data.name, email: data.email, role: data.role };
        sessionStorage.setItem(SESSION_USER, JSON.stringify(session));
        setUser(session);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }
    return { ok: false, error: "Server not available." };
  };

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_USER);
    setUser(null);
  };

  const isAdmin = user?.role === "admin";
  const isManager = user?.role === "manager" || user?.role === "admin";
  const isStaff = user?.role === "staff";

  return (
    <AuthContext.Provider
      value={{ user, login, register, logout, isAdmin, isManager, isStaff }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;