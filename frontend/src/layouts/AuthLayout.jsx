import { Outlet, Navigate } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";

export default function AuthLayout() {
  const { isAuthenticated } = useAuthContext();
  if (isAuthenticated) return <Navigate to="/" replace />;
  return (
    <div className="min-h-screen bg-[#0f1117] flex items-center justify-center px-4">
      <Outlet />
    </div>
  );
}
