import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import './Refills.css';

const EMPTY_FORM = {
  medicineId: '',
  quantity: '',
  purchaseDate: '',
  expiryDate: '',
};

function getId(value) {
  return typeof value === 'string' ? value : value?._id;
}

function getDateInputValue(value) {
  return typeof value === 'string' ? value.slice(0, 10) : '';
}

function formatDate(value) {
  const dateValue = getDateInputValue(value);
  const [year, month, day] = dateValue.split('-').map(Number);

  if (!year || !month || !day) {
    return 'Date unavailable';
  }

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function Refills() {
  const [medicines, setMedicines] = useState([]);
  const [refills, setRefills] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingRefillId, setDeletingRefillId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRefillId, setEditingRefillId] = useState('');

  const loadData = async (showLoading = true) => {
    if (showLoading) {
      setIsLoading(true);
    }
    setError('');

    try {
      const [medicineResult, refillResult] = await Promise.all([
        apiRequest('GET', '/medicines'),
        apiRequest('GET', '/refills'),
      ]);

      if (medicineResult.error) {
        throw new Error(medicineResult.error);
      }
      if (refillResult.error) {
        throw new Error(refillResult.error);
      }
      if (!Array.isArray(medicineResult.data?.medicines)) {
        throw new Error('The medicines response was invalid.');
      }
      if (!Array.isArray(refillResult.data?.refills)) {
        throw new Error('The refill history response was invalid.');
      }

      setMedicines(medicineResult.data.medicines);
      setRefills(refillResult.data.refills);
    } catch (loadError) {
      setError(loadError.message || 'Unable to load refill information.');
    } finally {
      if (showLoading) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getMedicineForRefill = (refill) => {
    if (refill.medicineId && typeof refill.medicineId === 'object') {
      return refill.medicineId;
    }

    return medicines.find(
      (medicine) => medicine._id === getId(refill.medicineId)
    );
  };

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setEditingRefillId('');
    setIsFormOpen(false);
  };

  const handleOpenForm = () => {
    setError('');
    setSuccess('');

    if (isFormOpen) {
      resetForm();
      return;
    }

    setFormData(EMPTY_FORM);
    setEditingRefillId('');
    setIsFormOpen(true);
  };

  const handleEdit = (refill) => {
    setError('');
    setSuccess('');
    setEditingRefillId(refill._id);
    setFormData({
      medicineId: getId(refill.medicineId) || '',
      quantity: String(refill.quantity ?? ''),
      purchaseDate: getDateInputValue(refill.purchaseDate),
      expiryDate: getDateInputValue(refill.expiryDate),
    });
    setIsFormOpen(true);
  };

  const handleChange = (event) => {
    setFormData((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!editingRefillId && !formData.medicineId) {
      setError('Select a medicine for this refill.');
      return;
    }

    if (!formData.quantity || !formData.purchaseDate || !formData.expiryDate) {
      setError('Complete all required refill fields.');
      return;
    }

    const quantity = Number(formData.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setError('Refill quantity must be a positive whole number.');
      return;
    }

    if (formData.expiryDate < formData.purchaseDate) {
      setError('Expiry date cannot be earlier than purchase date.');
      return;
    }

    const body = {
      quantity,
      purchaseDate: formData.purchaseDate,
      expiryDate: formData.expiryDate,
    };

    if (!editingRefillId) {
      body.medicineId = formData.medicineId;
    }

    setIsSaving(true);

    try {
      const result = await apiRequest(
        editingRefillId ? 'PUT' : 'POST',
        editingRefillId ? `/refills/${editingRefillId}` : '/refills',
        body
      );

      if (result.error) {
        throw new Error(result.error);
      }

      setSuccess(
        result.data?.message ||
          (editingRefillId
            ? 'Refill updated successfully.'
            : 'Refill added successfully.')
      );
      resetForm();
      await loadData(false);
    } catch (saveError) {
      setError(saveError.message || 'Unable to save this refill.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (refill) => {
    const medicine = getMedicineForRefill(refill);
    const medicineName = medicine?.name || 'this medicine';
    const confirmed = window.confirm(
      `Delete the refill record for ${medicineName}? This will remove its quantity from the stock total.`
    );

    if (!confirmed) {
      return;
    }

    setError('');
    setSuccess('');
    setDeletingRefillId(refill._id);

    try {
      const result = await apiRequest('DELETE', `/refills/${refill._id}`);
      if (result.error) {
        throw new Error(result.error);
      }

      setSuccess(result.data?.message || 'Refill deleted successfully.');
      if (editingRefillId === refill._id) {
        resetForm();
      }
      await loadData(false);
    } catch (deleteError) {
      setError(deleteError.message || 'Unable to delete this refill.');
    } finally {
      setDeletingRefillId('');
    }
  };

  const recentRefills = refills.slice(0, 3);

  return (
    <main className="refills-page">
      <header className="refills-heading">
        <div>
          <p className="refills-eyebrow">MEDICATION MANAGEMENT</p>
          <h1>Refill Management</h1>
          <p>Record refills and review your medicine purchase history.</p>
        </div>
        <button
          type="button"
          className="refill-primary-button"
          onClick={handleOpenForm}
        >
          {isFormOpen ? 'Cancel' : '+ Add New Refill'}
        </button>
      </header>

      {error && (
        <p className="refill-alert error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="refill-alert success" role="status">
          {success}
        </p>
      )}

      {isLoading ? (
        <p className="refill-empty-state">Loading your refill information...</p>
      ) : (
        <>
          <section className="refill-overview" aria-label="Refill overview">
            <article className="refill-total-card">
              <span className="refill-total-icon" aria-hidden="true">↻</span>
              <div>
                <p>Total refill records</p>
                <strong>{refills.length}</strong>
              </div>
            </article>

            <article className="refill-recent-card">
              <div className="refill-section-heading">
                <div>
                  <h2>Recently refilled medicines</h2>
                  <p>Most recent refill records</p>
                </div>
              </div>
              {recentRefills.length === 0 ? (
                <p className="refill-inline-empty">
                  {error ? 'Recent refills are unavailable.' : 'No refills recorded yet.'}
                </p>
              ) : (
                <div className="recent-refill-list">
                  {recentRefills.map((refill) => {
                    const medicine = getMedicineForRefill(refill);
                    return (
                      <div className="recent-refill-item" key={refill._id}>
                        <div>
                          <strong>{medicine?.name || 'Medicine unavailable'}</strong>
                          <span>{formatDate(refill.purchaseDate)}</span>
                        </div>
                        <span className="recent-refill-quantity">
                          +{refill.quantity}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </section>

          {isFormOpen && (
            <section className="refill-form-panel">
              <div className="refill-section-heading">
                <div>
                  <h2>{editingRefillId ? 'Edit refill record' : 'Add new refill'}</h2>
                  <p>
                    {editingRefillId
                      ? 'Update its quantity and dates.'
                      : 'Choose one of your medicines and enter the refill details.'}
                  </p>
                </div>
              </div>

              {medicines.length === 0 && !editingRefillId ? (
                <p className="refill-inline-empty">
                  Add a medicine before creating a refill record.
                </p>
              ) : (
                <form className="refill-form" onSubmit={handleSubmit}>
                  <label htmlFor="refill-medicine">Medicine</label>
                  {editingRefillId ? (
                    <div className="refill-medicine-readonly">
                      {getMedicineForRefill(
                        refills.find((refill) => refill._id === editingRefillId) || {}
                      )?.name || 'Medicine unavailable'}
                      <small>
                        Medicine cannot be changed for an existing refill record.
                      </small>
                    </div>
                  ) : (
                    <select
                      id="refill-medicine"
                      name="medicineId"
                      value={formData.medicineId}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select a medicine</option>
                      {medicines.map((medicine) => (
                        <option key={medicine._id} value={medicine._id}>
                          {medicine.name} — {medicine.dosage}
                        </option>
                      ))}
                    </select>
                  )}

                  <label htmlFor="refill-quantity">Refill quantity (tablets)</label>
                  <input
                    id="refill-quantity"
                    name="quantity"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={formData.quantity}
                    onChange={handleChange}
                    required
                  />

                  <label htmlFor="refill-purchase-date">Purchase date</label>
                  <input
                    id="refill-purchase-date"
                    name="purchaseDate"
                    type="date"
                    value={formData.purchaseDate}
                    onChange={handleChange}
                    required
                  />

                  <label htmlFor="refill-expiry-date">Expiry date</label>
                  <input
                    id="refill-expiry-date"
                    name="expiryDate"
                    type="date"
                    min={formData.purchaseDate || undefined}
                    value={formData.expiryDate}
                    onChange={handleChange}
                    required
                  />

                  <p className="refill-stock-note">
                    Refill quantities are included in stock automatically. Do not
                    add them to the medicine quantity separately.
                  </p>
                  <div className="refill-form-actions">
                    <button
                      type="button"
                      className="refill-secondary-button"
                      disabled={isSaving}
                      onClick={resetForm}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="refill-primary-button"
                      disabled={isSaving}
                    >
                      {isSaving
                        ? 'Saving...'
                        : editingRefillId
                          ? 'Save changes'
                          : 'Save refill'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          <section className="refill-history-section">
            <div className="refill-section-heading">
              <div>
                <h2>Refill history</h2>
                <p>Review and manage your recorded refills.</p>
              </div>
              <span className="refill-history-count">{refills.length}</span>
            </div>

            {refills.length === 0 ? (
              error ? null : (
                <p className="refill-empty-state">
                  No refill records yet. Add a refill to see it here.
                </p>
              )
            ) : (
              <div className="refill-history-list">
                {refills.map((refill) => {
                  const medicine = getMedicineForRefill(refill);
                  const isDeleting = deletingRefillId === refill._id;

                  return (
                    <article className="refill-history-item" key={refill._id}>
                      <div className="refill-medicine">
                        <span className="refill-medicine-icon" aria-hidden="true">
                          +
                        </span>
                        <div>
                          <h3>{medicine?.name || 'Medicine unavailable'}</h3>
                          <p>{medicine?.dosage || 'Dosage not provided'}</p>
                        </div>
                      </div>
                      <div className="refill-history-detail">
                        <span>Quantity</span>
                        <strong>{refill.quantity} tablets</strong>
                      </div>
                      <div className="refill-history-detail">
                        <span>Purchase date</span>
                        <strong>{formatDate(refill.purchaseDate)}</strong>
                      </div>
                      <div className="refill-history-detail">
                        <span>Expiry date</span>
                        <strong>{formatDate(refill.expiryDate)}</strong>
                      </div>
                      <div className="refill-record-actions">
                        <button
                          type="button"
                          className="refill-edit-button"
                          disabled={isDeleting || Boolean(deletingRefillId)}
                          onClick={() => handleEdit(refill)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="refill-delete-button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(refill)}
                        >
                          {isDeleting ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export default Refills;
