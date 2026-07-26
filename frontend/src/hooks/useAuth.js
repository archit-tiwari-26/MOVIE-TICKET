import { useAuthContext } from "../context/AuthContext";

/**
 * Convenience hook — exposes auth state and actions
 * @returns {{ user, token, isAuthenticated, isLoading, login, logout }}
 */
const useAuth = () => {
  return useAuthContext();
};

export default useAuth;
