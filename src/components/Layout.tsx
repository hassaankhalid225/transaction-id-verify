import { NavLink, Outlet } from "react-router-dom";
import { useRecords } from "../context/RecordsContext";

export function Layout() {
  const { stats, loading, error, synced } = useRecords();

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
            <strong>{loading ? "…" : stats.total}</strong>
            <span>Total</span>
          </div>
          <div className="stat">
            <strong>{loading ? "…" : stats.verified}</strong>
            <span>Verified</span>
          </div>
          <div className="stat">
            <strong>{loading ? "…" : stats.pending}</strong>
            <span>Pending</span>
          </div>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {!synced && !error && (
        <div className="alert alert-warning" role="status">
          Cloud sync off — add JSONBin keys in Vercel (free, no card needed).
        </div>
      )}

      {synced && (
        <div className="sync-badge" role="status">
          Cloud synced — same data on every phone
        </div>
      )}

      <nav className="nav" aria-label="Pages">
        <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
          Add IDs
        </NavLink>
        <NavLink to="/verify" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
          Verify
        </NavLink>
      </nav>

      <main className="main">
        {loading ? <p className="loading">Loading data…</p> : <Outlet />}
      </main>

      <footer className="footer">
        <p>
          {synced
            ? "Data saved on JSONBin (free cloud) — shared on all mobiles."
            : "Data saved in this browser only until JSONBin is connected."}
        </p>
      </footer>
    </div>
  );
}
