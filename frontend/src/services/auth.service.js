import api from "./api";

export const authService = {
  signup: (data) =>
    api.post("/auth/signup", data).then((r) => r.data),

  login: (data) =>
    api.post("/auth/login", data).then((r) => r.data),

  profile: () =>
    api.get("/auth/profile").then((r) => r.data),

  logout: () =>
    api.post("/auth/logout").then((r) => r.data).catch(() => {}),
};
