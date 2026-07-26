import {
  createBrowserRouter,
  RouterProvider,
} from "react-router-dom";
import MainLayout      from "../layouts/MainLayout";
import AuthLayout      from "../layouts/AuthLayout";
import ProtectedRoute  from "../components/ProtectedRoute";

// Pages
import HomePage         from "../pages/HomePage";
import MoviesPage       from "../pages/MoviesPage";
import MovieDetailPage  from "../pages/MovieDetailPage";
import BookingPage      from "../pages/BookingPage";
import LoginPage        from "../pages/LoginPage";
import RegisterPage     from "../pages/RegisterPage";
import MyBookingsPage   from "../pages/MyBookingsPage";
import AdminDashboard   from "../pages/AdminDashboard";
import NotFoundPage     from "../pages/NotFoundPage";

const router = createBrowserRouter([
  {
    element: <MainLayout />,
    children: [
      { path: "/",           element: <HomePage /> },
      { path: "/movies",     element: <MoviesPage /> },
      { path: "/movies/:id", element: <MovieDetailPage /> },
      {
        path: "/book/:showtimeId",
        element: (
          <ProtectedRoute>
            <BookingPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/my-bookings",
        element: (
          <ProtectedRoute>
            <MyBookingsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/admin",
        element: (
          <ProtectedRoute adminOnly>
            <AdminDashboard />
          </ProtectedRoute>
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: "/login",    element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
    ],
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
