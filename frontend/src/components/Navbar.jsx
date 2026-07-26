import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import { authService } from "../services/auth.service";
import { useState } from "react";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuthContext();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await authService.logout();
    logout();
    navigate("/login");
  };

  const navLink = ({ isActive }) =>
    `text-sm font-medium transition-colors duration-150 ${
      isActive ? "text-indigo-400" : "text-[#8b8fa8] hover:text-[#e8eaf0]"
    }`;

  return (
    <header className="sticky top-0 z-50 bg-[#0f1117]/95 backdrop-blur border-b border-[#2a2d3a]">
      <div className="page-container flex items-center justify-between h-16">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg">
          <span className="w-7 h-7 bg-indigo-600 rounded flex items-center justify-center text-white text-xs">🎬</span>
          CineBook
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-7">
          <NavLink to="/" end className={navLink}>Home</NavLink>
          <NavLink to="/movies" className={navLink}>Movies</NavLink>
          {isAuthenticated && (
            <NavLink to="/my-bookings" className={navLink}>My Bookings</NavLink>
          )}
          {user?.role === "ADMIN" && (
            <NavLink to="/admin" className={navLink}>Admin</NavLink>
          )}
        </nav>

        {/* Auth */}
        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <span className="text-xs text-[#8b8fa8]">{user?.name || user?.email}</span>
              <button onClick={handleLogout} className="btn-secondary btn-sm">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login"    className="btn-ghost  btn-sm">Login</Link>
              <Link to="/register" className="btn-primary btn-sm">Sign Up</Link>
            </>
          )}
        </div>

        {/* Mobile burger */}
        <button
          className="md:hidden p-2 text-[#8b8fa8] hover:text-white"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-[#2a2d3a] bg-[#0f1117] px-4 pb-4 pt-2 flex flex-col gap-3">
          <NavLink to="/" end className={navLink} onClick={() => setMenuOpen(false)}>Home</NavLink>
          <NavLink to="/movies" className={navLink} onClick={() => setMenuOpen(false)}>Movies</NavLink>
          {isAuthenticated && (
            <NavLink to="/my-bookings" className={navLink} onClick={() => setMenuOpen(false)}>My Bookings</NavLink>
          )}
          {user?.role === "ADMIN" && (
            <NavLink to="/admin" className={navLink} onClick={() => setMenuOpen(false)}>Admin</NavLink>
          )}
          <div className="divider" />
          {isAuthenticated ? (
            <button onClick={handleLogout} className="btn-secondary text-left text-sm">Logout</button>
          ) : (
            <div className="flex gap-2">
              <Link to="/login"    className="btn-secondary flex-1 text-center text-sm py-2 rounded-lg" onClick={() => setMenuOpen(false)}>Login</Link>
              <Link to="/register" className="btn-primary  flex-1 text-center text-sm py-2 rounded-lg" onClick={() => setMenuOpen(false)}>Sign Up</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
