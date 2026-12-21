
import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import './Medicines.css';

function Medicines() {
  const [medicines, setMedicines] = useState([]);
  const [stockOverview, setStockOverview] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
 const [editingMedicineId, setEditingMedicineId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    dosage: '',
    quantity: '',
    purchaseDate: '',
    expiryDate: '',
    treatmentStartDate: '',
    treatmentEndDate: '',
  });

  const fetchMedicineData = async () => {
    setError('');

    try {
      const [medicineResult, stockResult] = await Promise.all([
        apiRequest('GET', '/medicines'),
        apiRequest('GET', '/stock'),
      ]);
      const errors = [];

      if (medicineResult.error) {
        errors.push(`Medicines: ${medicineResult.error}`);
      } else if (!Array.isArray(medicineResult.data?.medicines)) {
        errors.push('The medicines response was invalid.');
      } else {
        setMedicines(medicineResult.data.medicines);
      }

      if (stockResult.error) {
        errors.push(`Stock: ${stockResult.error}`);
      } else if (!Array.isArray(stockResult.data?.stock)) {
        errors.push('The stock response was invalid.');
      } else {
        setStockOverview(stockResult.data.stock);
      }

      if (errors.length > 0) {
        setError(errors.join(' '));
      }
    } catch (err) {
      setError(err.message || 'Unable to fetch medicines and stock.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicineData();
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const token = localStorage.getItem('token');

      const response = await fetch('/api/v1/medicines', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formData,
          quantity: Number(formData.quantity),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to add medicine');
      }

      alert('Medicine added successfully!');

      setFormData({
        name: '',
        dosage: '',
        quantity: '',
        purchaseDate: '',
        expiryDate: '',
        treatmentStartDate: '',
        treatmentEndDate: '',
      });

      setShowForm(false);
      setLoading(true);
      await fetchMedicineData();
    } catch (err) {
      setError(err.message);
    }
  };
  const handleDeleteMedicine = async (medicineId) => {
  const confirmDelete = window.confirm(
    'Are you sure you want to delete this medicine?'
  );

  if (!confirmDelete) return;

  setError('');

  try {
    const token = localStorage.getItem('token');

    const response = await fetch(`/api/v1/medicines/${medicineId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Unable to delete medicine');
    }

    setMedicines((previousMedicines) =>
      previousMedicines.filter(
        (medicine) => medicine._id !== medicineId
      )
    );
    setStockOverview((previousStock) =>
      previousStock.filter((stock) => stock.medicineId !== medicineId)
    );

    alert('Medicine deleted successfully!');
  } catch (err) {
    setError(err.message);
  }
};

const handleEditMedicine = (medicine) => {
  setEditingMedicineId(medicine._id);

  setFormData({
    name: medicine.name || '',
    dosage: medicine.dosage || '',
    quantity: medicine.quantity ?? '',
    purchaseDate: medicine.purchaseDate
      ? medicine.purchaseDate.slice(0, 10)
      : '',
    expiryDate: medicine.expiryDate
      ? medicine.expiryDate.slice(0, 10)
      : '',
    treatmentStartDate: medicine.treatmentStartDate
      ? medicine.treatmentStartDate.slice(0, 10)
      : '',
    treatmentEndDate: medicine.treatmentEndDate
      ? medicine.treatmentEndDate.slice(0, 10)
      : '',
  });

  setShowForm(true);
};
const handleUpdateMedicine = async (e) => {
  e.preventDefault();
  setError('');

  try {
    const token = localStorage.getItem('token');

    const response = await fetch(
      `/api/v1/medicines/${editingMedicineId}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formData,
          quantity: Number(formData.quantity),
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Unable to update medicine');
    }

    alert('Medicine updated successfully!');

    setEditingMedicineId(null);
    setShowForm(false);

    setFormData({
      name: '',
      dosage: '',
      quantity: '',
      purchaseDate: '',
      expiryDate: '',
      treatmentStartDate: '',
      treatmentEndDate: '',
    });

    setLoading(true);
    await fetchMedicineData();
  } catch (err) {
    setError(err.message);
  }
};
  return (
    <div className="medicines-page">
      <div className="medicines-heading">
        <h1>My Medicines 💊</h1>

        <button
          className="add-medicine-btn"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? 'Cancel' : '+ Add Medicine'}
        </button>
      </div>

      {error && <p className="medicine-error">{error}</p>}

      {showForm && (
<form
  className="medicine-form"
  onSubmit={editingMedicineId ? handleUpdateMedicine : handleAddMedicine}
>
          <h2>Add New Medicine</h2>
<button type="submit" className="save-medicine-btn">
  {editingMedicineId ? 'Update Medicine' : 'Save Medicine'}
</button>
          <label>Medicine Name</label>
          <input
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Enter medicine name"
            required
          />

          <label>Dosage</label>
          <input
            name="dosage"
            value={formData.dosage}
            onChange={handleChange}
            placeholder="Example: 500 mg - as prescribed"
            required
          />

          <label>Quantity (tablets)</label>
          <input
            type="number"
            name="quantity"
            value={formData.quantity}
            onChange={handleChange}
            min="1"
            step="1"
            required
          />

          <label>Purchase Date</label>
          <input
            type="date"
            name="purchaseDate"
            value={formData.purchaseDate}
            onChange={handleChange}
            required
          />

          <label>Expiry Date</label>
          <input
            type="date"
            name="expiryDate"
            value={formData.expiryDate}
            onChange={handleChange}
            required
          />

          <label>Treatment Start Date</label>
          <input
            type="date"
            name="treatmentStartDate"
            value={formData.treatmentStartDate}
            onChange={handleChange}
            required
          />

          <label>Treatment End Date</label>
          <input
            type="date"
            name="treatmentEndDate"
            value={formData.treatmentEndDate}
            onChange={handleChange}
            required
          />

          <button type="submit" className="save-medicine-btn">
            Save Medicine
          </button>
        </form>
      )}

      {loading ? (
        <p>Loading medicines...</p>
      ) : medicines.length === 0 ? (
        error ? null : <p>No medicines added yet.</p>
      ) : (
        medicines.map((medicine) => {
          const stock = stockOverview.find(
            (item) => item.medicineId === medicine._id
          );
          const expiryWarning = stock?.isExpired
            ? 'Expired'
            : stock?.isExpiringSoon
              ? stock.daysUntilExpiry === 0
                ? 'Expires today'
                : typeof stock.daysUntilExpiry === 'number'
                  ? `Expires in ${stock.daysUntilExpiry} day${stock.daysUntilExpiry === 1 ? '' : 's'}`
                  : 'Expiring soon'
              : '';

          return (
            <div key={medicine._id} className="medicine-card">

              {medicine.imageUrl && (
                <img
                  src={medicine.imageUrl}
                  alt={medicine.name}
                  className="medicine-image"
                />
              )}

              <h3>{medicine.name}</h3>
              <p>Dosage: {medicine.dosage}</p>
              <p>Initial quantity: {medicine.quantity} tablets</p>
              <div className="medicine-stock-panel">
                {typeof stock?.remainingStock === 'number' ? (
                  <p className="medicine-stock-remaining">
                    {stock.remainingStock} tablets remaining
                  </p>
                ) : (
                  <p className="medicine-stock-unavailable">
                    Current stock unavailable
                  </p>
                )}
                {stock?.isLowStock && (
                  <p className="medicine-stock-warning low-stock">
                    Low stock — threshold: {stock.lowStockThreshold} tablets
                  </p>
                )}
                {expiryWarning && (
                  <p
                    className={`medicine-stock-warning ${
                      stock.isExpired ? 'expired' : 'expiring'
                    }`}
                  >
                    {expiryWarning}
                  </p>
                )}
              </div>
              <p>
                Expiry Date:{' '}
                {medicine.expiryDate
                  ? new Date(medicine.expiryDate).toLocaleDateString()
                  : 'Not provided'}
              </p>
              <button
                className="edit-medicine-btn"
                onClick={() => handleEditMedicine(medicine)}
              >
                Edit Medicine
              </button>
              <button
                className="delete-medicine-btn"
                onClick={() => handleDeleteMedicine(medicine._id)}
              >
                Delete Medicine
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}

export default Medicines;
