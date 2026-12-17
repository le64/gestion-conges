import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, ClipboardList, LayoutDashboard, LogOut, Menu, Plus, ShieldCheck, Users, X } from 'lucide-react';
import { readStoredUser } from '../services/auth';

const baseNavigation = [
  { to: '/dashboard', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { to: '/mes-conges', label: 'Mes demandes', icon: ClipboardList },
  { to: '/nouvelle-demande', label: 'Nouvelle demande', icon: CalendarDays },
];

const pageTitles: Record<string, string> = {
  '/dashboard': 'Tableau de bord',
  '/mes-conges': 'Mes demandes de congé',
  '/nouvelle-demande': 'Nouvelle demande',
  '/espace-chef': 'Espace chef de service',
  '/espace-rh': 'Espace responsable RH',
};

function AuthenticatedLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const token = localStorage.getItem('token');
  const user = readStoredUser();

  if (!token || !user) {
    return <Navigate to="/" replace />;
  }

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/', { replace: true });
  };

  const navigation = [
    ...baseNavigation,
    ...(user.role === 'SERVICE_CHIEF'
      ? [{ to: '/espace-chef', label: 'Validation du service', icon: Users }]
      : user.role === 'HR_MANAGER'
        ? [{ to: '/espace-rh', label: 'Validation RH', icon: ShieldCheck }]
        : []),
  ];

  const roleLabel =
    user.role === 'AGENT'
      ? 'Agent'
      : user.role === 'SERVICE_CHIEF'
        ? 'Chef de service'
        : 'Responsable RH';

  const title = pageTitles[location.pathname] ?? 'Gestion des congés';
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`sidebar-wrapper${sidebarOpen ? ' show' : ''}`}>
        <Link className="sidebar-brand" to="/dashboard" onClick={() => setSidebarOpen(false)}>
          <CalendarDays aria-hidden="true" />
          <span>Gestion des congés</span>
        </Link>
        <div className="sidebar-menu-section">
          <p className="sidebar-menu-title">Espace personnel</p>
          <nav aria-label="Navigation principale">
            <ul className="sidebar-menu-list">
              {navigation.map(({ to, label, icon: Icon }) => (
                <li className="sidebar-menu-item" key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) => `sidebar-menu-link${isActive ? ' active' : ''}`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="sidebar-profile">
          <span className="sidebar-profile-img" aria-hidden="true">{initials}</span>
          <div className="sidebar-profile-info">
            <div className="sidebar-profile-name">{user.firstName} {user.lastName}</div>
            <div className="sidebar-profile-email">{roleLabel}</div>
          </div>
        </div>
      </aside>

      <main className="main-wrapper">
        <header className="navbar-custom">
          <div className="navbar-left">
            <button
              type="button"
              className="sidebar-toggle-btn"
              aria-label={sidebarOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <p className="navbar-context">Gestion des congés / Espace personnel</p>
              <h1 className="navbar-page-title">{title}</h1>
            </div>
          </div>
          <div className="navbar-actions">
            <Link className="btn-quick-action" to="/nouvelle-demande">
              <Plus size={16} aria-hidden="true" />
              <span>Nouvelle demande</span>
            </Link>
            <div className="navbar-user">
              <span className="navbar-user-avatar" aria-hidden="true">{initials}</span>
              <span className="navbar-profile-name">{user.firstName} {user.lastName}</span>
              <button type="button" className="icon-button" onClick={logout} aria-label="Déconnexion">
                <LogOut size={17} />
                <span>Déconnexion</span>
              </button>
            </div>
          </div>
        </header>
        <div className="app-content">
          <Outlet />
        </div>
        <footer className="footer-custom">
          <div className="footer-left">
            <span className="footer-logo"><CalendarDays aria-hidden="true" /> Gestion des congés</span>
            <span className="footer-separator">|</span>
            <span className="footer-copy">
              Interface conçue avec{' '}
              <a href="https://sparkadminpro.gumroad.com/" target="_blank" rel="noreferrer">Spark Admin</a>
              {' '}· Distribuée par{' '}
              <a href="https://themewagon.com/" target="_blank" rel="noreferrer">ThemeWagon</a>
            </span>
          </div>
          <a className="footer-link" href="https://opensource.org/licenses/MIT" target="_blank" rel="noreferrer">
            Licence MIT
          </a>
        </footer>
      </main>
    </div>
  );
}

export default AuthenticatedLayout;
