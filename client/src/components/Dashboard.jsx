
import { useEffect, useState } from 'react';
import './Dashboard.css';

function Dashboard({ user }) {
  const [medicineCount, setMedicineCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [remainingStock, setRemainingStock] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [todayDoses, setTodayDoses] = useState(0);
  const [takenDoses, setTakenDoses] = useState(0);
  const [alerts, setAlerts] = useState([]);


  useEffect(() => {
    const fetchMedicines = async () => {
      try {
        const token = localStorage.getItem('token');

        const response = await fetch('/api/v1/medicines', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to fetch medicines');
        }

        setMedicineCount(data.count ?? data.medicines?.length ?? 0);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    const fetchStock = async () => {
      try {
        const token = localStorage.getItem('token');

        const response = await fetch('/api/v1/stock', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to fetch stock');
        }

        const total = data.stock.reduce(
          (sum, medicine) => sum + medicine.remainingStock,
          0
        );

        const lowStock = data.stock.filter(
          medicine => medicine.isLowStock
        ).length;

        setRemainingStock(total);
        setLowStockCount(lowStock);
        const newAlerts = [];

data.stock.forEach((medicine) => {
  if (medicine.isExpired) {
    newAlerts.push(`${medicine.name} has expired.`);
  } else if (medicine.isExpiringSoon) {
    newAlerts.push(`${medicine.name} is nearing expiry.`);
  }

  if (medicine.isLowStock) {
    newAlerts.push(`${medicine.name} is running low on stock.`);
  }

  if (medicine.isTreatmentEndingSoon) {
    newAlerts.push(`${medicine.name} treatment is ending soon.`);
  }
});

setAlerts(newAlerts);
      } catch (err) {
        console.error('Stock error:', err.message);
      }
    };

    const fetchDoses = async () => {
      try {
        const token = localStorage.getItem('token');

        const response = await fetch('/api/v1/doses', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to fetch doses');
        }

        const today = new Date().toISOString().slice(0, 10);

        const todaysRecords = data.doses.filter(
          dose => dose.scheduledDate.slice(0, 10) === today
        );

        setTodayDoses(todaysRecords.length);

        setTakenDoses(
          todaysRecords.filter(dose => dose.status === 'taken').length
        );
      } catch (err) {
        console.error('Dose error:', err.message);
      }
    };

    fetchMedicines();
    fetchStock();
    fetchDoses();
  }, []);

  return (
    <main className="dashboard">
      <div className="dashboard-heading">
        <p className="tagline">PATIENT DASHBOARD</p>
        <h1>Hello, Welcome! 👋</h1>
        <p>Here's your medicine management overview.</p>
      </div>

      <div className="dashboard-cards">
        <div className="dashboard-card">
          <h3>💊</h3>
          <h2>My Medicines</h2>
          <p>
            {loading ? 'Loading...' : `${medicineCount} medicines`}
          </p>
          {error && <p>{error}</p>}
        </div>

        <div className="dashboard-card">
          <h3>📅</h3>
          <h2>Today's Doses</h2>
          <p>{takenDoses} of {todayDoses} doses taken today</p>
        </div>

        <div className="dashboard-card">
          <h3>📦</h3>
          <h2>Medicine Stock</h2>
          <p>{remainingStock} tablets remaining</p>
          <p>{lowStockCount} medicines running low</p>
        </div>

        <div className="dashboard-card">
          <h3>🔔</h3>
          <h2>Alerts</h2>
          <p>{alerts.length} alerts</p>

{alerts.length > 0 ? (
  <ul>
    {alerts.map((alert, index) => (
      <li key={index}>{alert}</li>
    ))}
  </ul>
) : (
  <p>No alerts right now.</p>
)}
        </div>
      </div>

      <div className="dashboard-welcome">
        <h2>Your Health, Your Responsibility ❤️</h2>
        <p>Logged in as: {user.email}</p>
        <p>
          Stay consistent with your doctor-prescribed medication schedule.
        </p>
      </div>
    </main>
  );
}

export default Dashboard;
