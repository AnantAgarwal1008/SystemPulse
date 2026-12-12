import { NavLink, Outlet } from 'react-router-dom';

export default function AppLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">SP</span><span>SystemPulse</span></div>
        <nav>
          <NavLink to="/">Dashboard</NavLink>
          <NavLink to="/services">Services</NavLink>
          <NavLink to="/incidents">Incidents</NavLink>
          <NavLink to="/runbooks">Runbooks</NavLink>
        </nav>
        <div className="sidebar-footer"><span className="status-dot up" />Monitoring active</div>
      </aside>
      <main><Outlet /></main>
    </div>
  );
}
