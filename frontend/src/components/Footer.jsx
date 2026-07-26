import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-[#2a2d3a] bg-[#0f1117] mt-16">
      <div className="page-container py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-white font-semibold">
          <span className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center text-white text-xs">🎬</span>
          CineBook
        </div>
        <p className="text-xs text-[#8b8fa8]">
          © {new Date().getFullYear()} CineBook. All rights reserved.
        </p>
        <div className="flex gap-5">
          <Link to="/"      className="text-xs text-[#8b8fa8] hover:text-[#e8eaf0]">Home</Link>
          <Link to="/movies" className="text-xs text-[#8b8fa8] hover:text-[#e8eaf0]">Movies</Link>
        </div>
      </div>
    </footer>
  );
}
