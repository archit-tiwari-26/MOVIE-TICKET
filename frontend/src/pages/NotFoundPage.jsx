import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <p className="text-7xl font-bold text-[#2a2d3a] mb-4">404</p>
      <h1 className="text-2xl font-semibold text-[#e8eaf0] mb-2">Page not found</h1>
      <p className="text-sm text-[#8b8fa8] mb-6">The page you're looking for doesn't exist.</p>
      <Link to="/" className="btn-primary">Go Home</Link>
    </div>
  );
}
