import { NavLink, Navigate, Route, Routes } from "react-router-dom";

import Auth from "@/screens/Auth";
import Home from "@/screens/Home";
import PhotoDetail from "@/screens/PhotoDetail";
import Profile from "@/screens/Profile";
import Explore from "@/screens/Explore";
import AdminModeration from "@/screens/AdminModeration";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    "block rounded-[var(--brand-radius)] px-3 py-2 text-sm font-medium transition-colors",
    isActive ? "bg-[var(--brand-hover)] text-[var(--brand-fg)]" : "text-[var(--brand-fg-muted)]",
  ].join(" ");

export default function App() {
  return (
    <div className="flex min-h-screen">
      <aside
        className="w-56 shrink-0 border-r p-4"
        style={{
          backgroundColor: "var(--brand-surface)",
          borderColor: "var(--brand-border)",
        }}
      >
        <p
          className="mb-4 px-3 text-sm font-semibold"
          style={{ fontFamily: "var(--brand-font-heading)" }}
        >
          {"midea-343"}
        </p>
        <nav className="flex flex-col gap-1">
          <NavLink to="/auth" className={navLinkClass}>
            {"Sign in & sign up"}
          </NavLink>
          <NavLink to="/home" className={navLinkClass}>
            {"Home"}
          </NavLink>
          <NavLink to="/photo-detail" className={navLinkClass}>
            {"Photo"}
          </NavLink>
          <NavLink to="/profile" className={navLinkClass}>
            {"Profile"}
          </NavLink>
          <NavLink to="/explore" className={navLinkClass}>
            {"Explore & search"}
          </NavLink>
          <NavLink to="/admin-moderation" className={navLinkClass}>
            {"Moderation queue"}
          </NavLink>
        </nav>
      </aside>
      <main className="flex-1 overflow-auto">
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/home" element={<Home />} />
          <Route path="/photo-detail" element={<PhotoDetail />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/admin-moderation" element={<AdminModeration />} />
          <Route path="*" element={<Navigate to="/auth" replace />} />
        </Routes>
      </main>
    </div>
  );
}
