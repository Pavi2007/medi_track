
import { useState, useEffect } from 'react';
import './App.css';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Medicines from './components/Medicines';
import Schedules from './components/Schedules';


function App() {
  const [showAuth, setShowAuth] = useState(false);
  const [showMedicines, setShowMedicines] = useState(false);
  const [showSchedules, setShowSchedules] = useState(false);
  const [user, setUser] = useState(null);
  const [checkingLogin, setCheckingLogin] = useState(true);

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

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setShowAuth(false);
    setShowSchedules(false);
    setShowMedicines(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setShowAuth(false);
    setShowMedicines(false);
    setShowSchedules(false);
  };

  if (checkingLogin) {
    return <p>Checking login...</p>;
  }

  return (
    <div className="app">
      <header className="navbar">
        <h2 className="logo">
          MediTrack <span>AI</span>
        </h2>

       {user && (
  <>
    <button
      className="login-btn"
      onClick={() => {
        setShowMedicines(false);
        setShowSchedules(false);
      }}
    >
      Dashboard
    </button>

    <button
      className="login-btn"
      onClick={() => {
        setShowMedicines(true);
        setShowSchedules(false);
      }}
    >
      My Medicines
    </button>

    <button
      className="login-btn"
      onClick={() => {
        setShowSchedules(true);
        setShowMedicines(false);
      }}
    >
      My Schedules
    </button>
  </>
)}

        {user ? (
          <button className="login-btn" onClick={handleLogout}>
            Logout
          </button>
        ) : (
          <button
            className="login-btn"
            onClick={() => setShowAuth(!showAuth)}
          >
            {showAuth ? 'Home' : 'Login'}
          </button>
        )}
      </header>

      {user ? (
  showSchedules ? (
    <Schedules />
  ) : showMedicines ? (
    <Medicines />
  ) : (
    <Dashboard user={user} />
  )
) : showAuth ? (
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
              and stay on top of your medication schedule — all in one place.
            </p>

            <div className="hero-buttons">
              <button
                className="primary-btn"
                onClick={() => setShowAuth(true)}
              >
                Get Started
              </button>

              <button className="secondary-btn">
                Learn More
              </button>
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
    </div>
  );
}

export default App;
