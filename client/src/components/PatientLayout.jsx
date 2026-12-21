import { useState } from 'react';
import './PatientLayout.css';

export const PATIENT_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'medicines', label: 'My Medicines', icon: 'medicine' },
  { id: 'schedules', label: 'My Schedules', icon: 'schedule' },
  { id: 'doses', label: 'Dose Tracking', icon: 'dose' },
  { id: 'refills', label: 'Refill Management', icon: 'refill' },
  { id: 'assistant', label: 'AI Medicine Assistant', icon: 'assistant' },
  { id: 'notifications', label: 'Notifications', icon: 'notification' },
  { id: 'profile', label: 'My Profile', icon: 'profile' },
];

function NavigationIcon({ name }) {
  const paths = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    medicine: (
      <>
        <path d="m8 3 13 13a4.24 4.24 0 0 1-6 6L2 9a4.24 4.24 0 0 1 6-6Z" />
        <path d="m7.5 7.5 6 6" />
      </>
    ),
    schedule: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
        <path d="m9 15 2 2 4-4" />
      </>
    ),
    dose: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    refill: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" />
      </>
    ),
    assistant: (
      <>
        <path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M5.6 18.4l2.1-2.1M12 18v3M18.4 18.4l-2.1-2.1M18 12h3M18.4 5.6l-2.1 2.1" />
        <circle cx="12" cy="12" r="4" />
      </>
    ),
    notification: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    profile: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21a7 7 0 0 1 14 0" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
      </>
    ),
    collapse: <path d="m15 18-6-6 6-6" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="m18 6-12 12M6 6l12 12" />,
  };

  return (
    <svg
      aria-hidden="true"
      className="navigation-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function PatientLayout({
  activeView,
  onNavigate,
  onLogout,
  user,
  unreadNotificationCount = 0,
  children,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const patientName =
    typeof user?.name === 'string' ? user.name.trim() : '';

  const selectView = (view) => {
    onNavigate(view);
    setIsMobileOpen(false);
  };

  const handleLogout = () => {
    setIsMobileOpen(false);
    onLogout();
  };

  return (
    <div className={`patient-layout${isCollapsed ? ' is-collapsed' : ''}`}>
      {isMobileOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <aside
        className={`patient-sidebar${isMobileOpen ? ' is-mobile-open' : ''}`}
        aria-label="Patient navigation"
      >
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path
                d="M16 3.5 26.8 9.7v12.6L16 28.5 5.2 22.3V9.7L16 3.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="M16 10v12M10 16h12"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="brand-name">
            <span>MediTrack</span>
            <strong>AI</strong>
          </div>
          <button
            type="button"
            className="mobile-close-button"
            aria-label="Close navigation menu"
            onClick={() => setIsMobileOpen(false)}
          >
            <NavigationIcon name="close" />
          </button>
        </div>

        <div className="sidebar-section-label">MENU</div>
        <nav className="sidebar-navigation">
          {PATIENT_NAV_ITEMS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`sidebar-link${activeView === item.id ? ' is-active' : ''}`}
              aria-current={activeView === item.id ? 'page' : undefined}
              aria-label={
                item.id === 'notifications' && unreadNotificationCount > 0
                  ? `${item.label}, ${unreadNotificationCount} unread`
                  : undefined
              }
              title={isCollapsed ? item.label : undefined}
              onClick={() => selectView(item.id)}
            >
              <NavigationIcon name={item.icon} />
              <span className="sidebar-link-label">{item.label}</span>
              {item.id === 'notifications' && unreadNotificationCount > 0 && (
                <span className="sidebar-notification-count">
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="sidebar-link sidebar-logout"
            title={isCollapsed ? 'Logout' : undefined}
            onClick={handleLogout}
          >
            <NavigationIcon name="logout" />
            <span className="sidebar-link-label">Logout</span>
          </button>
        </div>

        <button
          type="button"
          className="sidebar-collapse-button"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!isCollapsed}
          onClick={() => setIsCollapsed((collapsed) => !collapsed)}
        >
          <NavigationIcon name="collapse" />
        </button>
      </aside>

      <div className="patient-content">
        <header className="patient-topbar">
          <button
            type="button"
            className="mobile-menu-button"
            aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileOpen}
            onClick={() => setIsMobileOpen((open) => !open)}
          >
            <NavigationIcon name={isMobileOpen ? 'close' : 'menu'} />
          </button>
          <div className="topbar-user">
            <span>{patientName}</span>
            <div className="user-avatar" aria-hidden="true">
              <NavigationIcon name="profile" />
            </div>
          </div>
        </header>
        <main className="patient-main">{children}</main>
      </div>
    </div>
  );
}

export default PatientLayout;
