import { useMemo } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { getStats } from "../storage";

export function Layout() {
  const location = useLocation();
  const stats = useMemo(() => getStats(), [location.key]);

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            ✓
          </span>
          <div>
            <h1>Transaction ID</h1>
            <p>Verify System</p>
          </div>
        </div>
        <div className="stats" aria-label="Statistics">
          <div className="stat">
            <strong>{stats.total}</strong>
            <span>Total</span>
          </div>
          <div className="stat">
            <strong>{stats.verified}</strong>
            <span>Verified</span>
          </div>
          <div className="stat">
            <strong>{stats.pending}</strong>
            <span>Pending</span>
          </div>
        </div>
      </header>

      <nav className="nav" aria-label="Pages">
        <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
          Add IDs
        </NavLink>
        <NavLink to="/verify" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
          Verify
        </NavLink>
      </nav>

      <main className="main">
        <Outlet />
      </main>

      <footer className="footer">
        <p>Data is stored in this browser. Frontend-only deploy on Vercel.</p>
      </footer>
    </div>
  );
}
