import { createContext, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation } from "react-router-dom";
import { api, refreshSession, setExpiredHandler, setToken } from "./api";
import { Loading, ErrorState } from "../components/ui";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ ready: false, user: null });
  const client = useQueryClient();

  useEffect(() => {
    setExpiredHandler(() => setState({ ready: true, user: null }));
    refreshSession().then((s) => setState({ ready: true, user: s.user })).catch(() => setState({ ready: true, user: null }));
  }, []);

  const value = {
    ...state,
    can: (p) => !!state.user?.permissions.includes(p),
    isStaff: (state.user?.permissions.filter((p) => p !== "DELIVERY_EXECUTE").length ?? 0) > 0,
    async login(email, password) {
      const { data } = await api.post("/auth/login", { email, password });
      setToken(data.accessToken);
      client.clear();
      setState({ ready: true, user: data.user });
      return data.user;
    },
    async logout() {
      await api.post("/auth/logout").catch(() => {});
      setToken(null);
      client.clear();
      setState({ ready: true, user: null });
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** UX guard only. The server checks every request itself. */
export function Protected({ permission, staff, children }) {
  const { ready, user, can, isStaff } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if ((permission && !can(permission)) || (staff && !isStaff)) return <ErrorState message="You do not have permission to view this page." />;
  return children;
}
