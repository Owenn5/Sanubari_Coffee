import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, setApiToken } from "@/services/api";
import { User } from "@/types";

const TOKEN_KEY = "@sanubari_token";
const USER_KEY = "@sanubari_user";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isOfflineDemo: boolean;
  login: (username: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    phone: string;
    email: string;
    address?: string;
    username: string;
    password: string;
  }) => Promise<void>;
  updateProfile: (payload: {
    name?: string;
    phone?: string;
    email?: string;
    password?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOfflineDemo, setIsOfflineDemo] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedUser] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (savedToken) setApiToken(savedToken);
        if (savedUser) setUser(JSON.parse(savedUser));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persistSession = async (token: string, nextUser: User, offline = false) => {
    setApiToken(token);
    setUser(nextUser);
    setIsOfflineDemo(offline);
    await Promise.all([
      AsyncStorage.setItem(TOKEN_KEY, token),
      AsyncStorage.setItem(USER_KEY, JSON.stringify(nextUser)),
    ]);
  };

  const login = async (username: string, password: string): Promise<User> => {
    try {
      const res = await api.login(username, password);
      await persistSession(res.token, res.user, false);
      return res.user;
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      const isNetworkError =
        message.includes("Network") ||
        message.includes("Failed to fetch") ||
        message.includes("Aborted");
      if (!isNetworkError) throw err;

      const lower = username.toLowerCase().trim();
      const base = lower.split("@")[0].replace(/\s+/g, "");
      if (password !== `${base}123`) {
        throw new Error("Password salah. Silakan coba lagi.");
      }
      const isAdmin = lower === "admin@gmail.com" || lower === "admin";
      const isEmp =
        [
          "danny",
          "robb",
          "jon",
          "jaime",
          "danny@gmail.com",
          "robb@gmail.com",
          "jon@gmail.com",
          "jaime@gmail.com",
        ].includes(lower) || username.toUpperCase().startsWith("EM");
      const demoUser: User = {
        id: isAdmin || isEmp ? "EM0001" : "demo-user",
        name: isAdmin ? "Admin Sanubari" : isEmp ? "Danny" : username === "nurulaisha" ? "Nurul Aisha" : username,
        email: username.includes("@") ? username : `${lower}@gmail.com`,
        phone: "081313445577",
        address: "Jl. Sanubari No. 12, Malang",
        username,
        role: isAdmin ? "ADMIN" : isEmp ? "EMPLOYEE" : "CUSTOMER",
        staffRole: isAdmin ? "Admin" : isEmp ? "Manager" : undefined,
      };
      await persistSession("demo-token", demoUser, true);
      return demoUser;
    }
  };

  const register = async (payload: {
    name: string;
    phone: string;
    email: string;
    address?: string;
    username: string;
    password: string;
  }) => {
    try {
      const res = await api.register(payload);
      await persistSession(res.token, res.user, false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      const isNetworkError =
        message.includes("Network") ||
        message.includes("Failed to fetch") ||
        message.includes("Aborted");
      if (!isNetworkError) throw err;

      await persistSession(
        "demo-token",
        {
          id: "CU0005",
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          address: payload.address,
          username: payload.username,
        },
        true
      );
    }
  };

  const refreshUser = useCallback(async () => {
    if (isOfflineDemo) return;
    try {
      const res = await api.me();
      setUser(res.user);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(res.user));
    } catch {
      // ignore if offline
    }
  }, [isOfflineDemo]);

  const updateProfile = async (payload: {
    name?: string;
    phone?: string;
    email?: string;
    password?: string;
  }) => {
    if (!isOfflineDemo) {
      const res = await api.updateProfile(payload);
      setUser(res.user);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(res.user));
      return;
    }
    if (user) {
      const { password: _ignored, ...safeFields } = payload;
      const updated = { ...user, ...safeFields };
      setUser(updated);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(updated));
    }
  };

  const logout = async () => {
    setApiToken(null);
    setUser(null);
    setIsOfflineDemo(false);
    await Promise.all([
      AsyncStorage.removeItem(TOKEN_KEY),
      AsyncStorage.removeItem(USER_KEY),
    ]);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, isOfflineDemo, login, register, updateProfile, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
