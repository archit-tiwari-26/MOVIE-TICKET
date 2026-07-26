/**
 * tokenStorage — abstraction over localStorage for JWT token management
 * Using a module so storage key is always consistent
 */
const TOKEN_KEY = "cinebook_access_token";

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};
