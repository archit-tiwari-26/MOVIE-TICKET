/**
 * AuthContext.jsx — Authentication state and actions.
 *
 * Listens for the "auth:session-expired" event fired by the Axios interceptor
 * (api.js) when a 401 is received, then clears the auth state.
 *
 * login(userData, token) — call after successful login / signup
 * logout()               — call on manual logout
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { tokenStorage } from "../utils/tokenStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]         = useState(null);
  const [token, setToken]       = useState(tokenStorage.get());
  const [isLoading, setIsLoading] = useState(true);

  // ── Hydrate from localStorage on first load ────────────────────────────────
  useEffect(() => {
    const stored = tokenStorage.get();
    if (stored) {
      try {
        const payload = JSON.parse(atob(stored.split(".")[1]));
        if (payload.exp * 1000 > Date.now()) {
          setUser(payload);
          setToken(stored);
        } else {
          // Token expired while the app was closed
          tokenStorage.clear();
        }
      } catch {
        tokenStorage.clear();
      }
    }
    setIsLoading(false);
  }, []);

  // ── Listen for session-expired events fired by Axios interceptor ────────────
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setToken(null);
      // The Axios interceptor already cleared the token and will redirect
    };
    window.addEventListener("auth:session-expired", onExpired);
    return () => window.removeEventListener("auth:session-expired", onExpired);
  }, []);

  const login = useCallback((userData, accessToken) => {
    tokenStorage.set(accessToken);
    setToken(accessToken);
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setToken(null);
    setUser(null);
  }, []);

  const isAuthenticated = Boolean(token && user);
  const isAdmin         = user?.role === "ADMIN";

  return (
    <AuthContext.Provider
      value={{ user, token, isAuthenticated, isAdmin, isLoading, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuthContext must be used within AuthProvider");
  return ctx;
}

export default AuthContext;
