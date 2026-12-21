
import { useState, useEffect } from 'react';
import './App.css';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Medicines from './components/Medicines';
import Schedules from './components/Schedules';
import DoseTracking from './components/DoseTracking';
import Refills from './components/Refills';
import Assistant from './components/Assistant';
import Notifications from './components/Notifications';
import PatientLayout, { PATIENT_NAV_ITEMS } from './components/PatientLayout';
import { apiRequest } from './lib/api';

function App() {
  const [showAuth, setShowAuth] = useState(false);
  const [activeView, setActiveView] = useState('dashboard');
  const [user, setUser] = useState(null);
  const [checkingLogin, setCheckingLogin] = useState(true);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);

  // Restore login when the page reloads
  useEffect(() => {
    const verifyLogin = async () => {
      const token = localStorage.getItem('token');

      if (!token) {
        setCheckingLogin(false);
        return;
      }

      try {
        const response = await fetch('/api/v1/auth/profile', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (response.ok) {
          setUser(data.user);
        } else {
          localStorage.removeItem('token');
          setUser(null);
        }
      } catch (error) {
        console.error('Login verification failed:', error);
      } finally {
        setCheckingLogin(false);
      }
    };

    verifyLogin();
  }, []);

  useEffect(() => {
    let isCurrent = true;

    const fetchUnreadNotificationCount = async () => {
      if (!user) {
        setUnreadNotificationCount(0);
        return;
      }

      const result = await apiRequest('GET', '/notifications');
      if (!isCurrent) return;

      if (result.error) {
        console.error('Unable to load notification count:', result.error);
        return;
      }

      setUnreadNotificationCount(result.data.unreadCount ?? 0);
    };

    fetchUnreadNotificationCount();
    return () => {
      isCurrent = false;
    };
  }, [user]);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setShowAuth(false);
    setActiveView('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setUnreadNotificationCount(0);
    setShowAuth(false);
    setActiveView('dashboard');
  };

  if (checkingLogin) {
    return <p>Checking login...</p>;
  }

  const activeNavItem = PATIENT_NAV_ITEMS.find(
    (item) => item.id === activeView
  );

  return (
    <div className="app">
      {user ? (
        <PatientLayout
          activeView={activeView}
          onNavigate={setActiveView}
          onLogout={handleLogout}
          user={user}
          unreadNotificationCount={unreadNotificationCount}
        >
          {activeView === 'dashboard' ? (
            <Dashboard user={user} />
          ) : activeView === 'medicines' ? (
            <Medicines />
          ) : activeView === 'schedules' ? (
            <Schedules />
          ) : activeView === 'doses' ? (
            <DoseTracking />
          ) : activeView === 'refills' ? (
            <Refills />
          ) : activeView === 'assistant' ? (
            <Assistant />
          ) : activeView === 'notifications' ? (
            <Notifications onUnreadCountChange={setUnreadNotificationCount} />
          ) : (
            <section className="feature-placeholder">
              <span className="feature-placeholder-label">Coming soon</span>
              <h1>{activeNavItem?.label}</h1>
              <p>
                This section is not available yet. Your existing medicine and
                schedule data remains available in the corresponding sections.
              </p>
            </section>
          )}
        </PatientLayout>
      ) : (
        <>
          <header className="navbar">
            <h2 className="logo">
              MediTrack <span>AI</span>
            </h2>
            <button
              className="login-btn"
              onClick={() => setShowAuth(!showAuth)}
            >
              {showAuth ? 'Home' : 'Login'}
            </button>
          </header>

          {showAuth ? (
            <Auth onLoginSuccess={handleLoginSuccess} />
          ) : (
            <main className="hero">
              <div className="hero-content">
                <p className="tagline">YOUR PERSONAL MEDICINE COMPANION</p>

                <h1>
                  Take control of your
                  <span> medication journey.</span>
                </h1>

                <p className="description">
                  Manage your medicines, track your doses, monitor your stock
                  and stay on top of your medication schedule — all in one
                  place.
                </p>

                <div className="hero-buttons">
                  <button
                    className="primary-btn"
                    onClick={() => setShowAuth(true)}
                  >
                    Get Started
                  </button>

                  <button className="secondary-btn">Learn More</button>
                </div>
              </div>

              <div className="hero-card">
                <div className="card-icon">💊</div>
                <h3>Your Health, Organized</h3>
                <p>Never lose track of your medication schedule.</p>
                <div className="feature"><span>✓</span> Medicine reminders</div>
                <div className="feature"><span>✓</span> Stock monitoring</div>
                <div className="feature"><span>✓</span> Expiry alerts</div>
                <div className="feature"><span>✓</span> Dose tracking</div>
              </div>
            </main>
          )}

          <footer>
            MediTrack AI © 2026 | Your health matters.
          </footer>
        </>
      )}
    </div>
  );
}

export default App;
