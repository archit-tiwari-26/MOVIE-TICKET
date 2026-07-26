import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authService } from "../services/auth.service";
import { useAuthContext } from "../context/AuthContext";

export default function RegisterPage() {
  const { login }   = useAuthContext();
  const navigate    = useNavigate();

  const [form, setForm]       = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) { setError("Passwords do not match."); return; }
    if (form.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setLoading(true);
    try {
      const res = await authService.signup({ name: form.name, email: form.email, password: form.password });
      login(res.data.user, res.data.token);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="card p-8">
        <div className="mb-8">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white text-lg mb-4">🎬</div>
          <h1 className="text-2xl font-semibold text-[#e8eaf0]">Create account</h1>
          <p className="text-sm text-[#8b8fa8] mt-1">Join CineBook and start booking tickets</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input name="name" type="text" required value={form.name} onChange={handleChange}
              placeholder="John Doe" className="input" autoComplete="name" />
          </div>
          <div>
            <label className="label">Email</label>
            <input name="email" type="email" required value={form.email} onChange={handleChange}
              placeholder="you@example.com" className="input" autoComplete="email" />
          </div>
          <div>
            <label className="label">Password</label>
            <input name="password" type="password" required value={form.password} onChange={handleChange}
              placeholder="Min. 6 characters" className="input" autoComplete="new-password" />
          </div>
          <div>
            <label className="label">Confirm Password</label>
            <input name="confirm" type="password" required value={form.confirm} onChange={handleChange}
              placeholder="••••••••" className="input" autoComplete="new-password" />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
            {loading ? "Creating account…" : "Create Account"}
          </button>
        </form>

        <p className="text-center text-sm text-[#8b8fa8] mt-6">
          Already have an account?{" "}
          <Link to="/login" className="text-indigo-400 hover:text-indigo-300 font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
