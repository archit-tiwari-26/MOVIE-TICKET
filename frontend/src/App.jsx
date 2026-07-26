import { AuthProvider }  from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import AppRouter         from "./router/AppRouter";

/**
 * App — root component.
 *
 * Provider order (outer to inner):
 *   ToastProvider  — notification system (no auth dependency)
 *   AuthProvider   — JWT state, listens for auth:session-expired
 *   AppRouter      — routes, protected routes, pages
 */
function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
