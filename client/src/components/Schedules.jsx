
import { useEffect, useState } from 'react';
import { formatTimeFor12Hour, to24HourTime, to12HourTime } from '../lib/scheduleTime';
import './Schedules.css';

function Schedules() {
  const [medicines, setMedicines] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    medicineId: '',
    daysOfWeek: [],
    hour: '',
    minute: '',
    period: 'AM',
    foodInstruction: 'none',
  });

  const days = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
  ];

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [medicineResponse, scheduleResponse] = await Promise.all([
        fetch('/api/v1/medicines', { headers }),
        fetch('/api/v1/schedules', { headers }),
      ]);

      const medicineData = await medicineResponse.json();
      const scheduleData = await scheduleResponse.json();

      if (!medicineResponse.ok) {
        throw new Error(medicineData.message || 'Unable to fetch medicines');
      }

      if (!scheduleResponse.ok) {
        throw new Error(scheduleData.message || 'Unable to fetch schedules');
      }

      setMedicines(medicineData.medicines || []);
      setSchedules(scheduleData.schedules || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const resetForm = () => {
    setFormData({
      medicineId: '',
      daysOfWeek: [],
      hour: '',
      minute: '',
      period: 'AM',
      foodInstruction: 'none',
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  const handleDayChange = (day) => {
    setFormData((previous) => ({
      ...previous,
      daysOfWeek: previous.daysOfWeek.includes(day)
        ? previous.daysOfWeek.filter((item) => item !== day)
        : [...previous.daysOfWeek, day],
    }));
  };

  // Edit an existing schedule
  const handleEditSchedule = (schedule) => {
    setEditingId(schedule._id);

    setFormData({
      medicineId: schedule.medicineId?._id || schedule.medicineId,
      daysOfWeek: schedule.daysOfWeek,
      ...to12HourTime(schedule.time),
      foodInstruction: schedule.foodInstruction,
    });

    setShowForm(true);
    setError('');
  };

  // Add or update a schedule
  const handleAddSchedule = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.daysOfWeek.length === 0) {
      setError('Please select at least one day.');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const { hour, minute, period, ...scheduleFields } = formData;

      const response = await fetch(
        editingId
          ? `/api/v1/schedules/${editingId}`
          : '/api/v1/schedules',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...scheduleFields,
            time: to24HourTime({ hour, minute, period }),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save schedule');
      }

      alert(
        editingId
          ? 'Schedule updated successfully!'
          : 'Medicine schedule created successfully!'
      );

      resetForm();
      setLoading(true);
      await fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Delete a schedule
  const handleDeleteSchedule = async (id) => {
    const confirmDelete = window.confirm(
      'Are you sure you want to delete this schedule?'
    );

    if (!confirmDelete) return;

    try {
      const token = localStorage.getItem('token');

      const response = await fetch(`/api/v1/schedules/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete schedule');
      }

      alert('Schedule deleted successfully!');
      setLoading(true);
      await fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="schedules-page">
      <div className="schedules-heading">
        <h1>My Medicine Schedules 📅</h1>

        <button
          className="add-schedule-btn"
          onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setEditingId(null);
              setShowForm(true);
            }
          }}
        >
          {showForm ? 'Cancel' : '+ Add Schedule'}
        </button>
      </div>

      {error && <p className="schedule-error">{error}</p>}

      {showForm && (
        <form className="schedule-form" onSubmit={handleAddSchedule}>
          <h2>
            {editingId ? 'Edit Medicine Schedule' : 'Create Medicine Schedule'}
          </h2>

          <label>Select Medicine</label>
          <select
            name="medicineId"
            value={formData.medicineId}
            onChange={handleChange}
            required
          >
            <option value="">Choose a medicine</option>

            {medicines.map((medicine) => (
              <option key={medicine._id} value={medicine._id}>
                {medicine.name}
              </option>
            ))}
          </select>

          <label>Select Days</label>

          <div className="days-list">
            {days.map((day) => (
              <label key={day} className="day-option">
                <input
                  type="checkbox"
                  checked={formData.daysOfWeek.includes(day)}
                  onChange={() => handleDayChange(day)}
                />
                {day.charAt(0).toUpperCase() + day.slice(1)}
              </label>
            ))}
          </div>

          <label>Medicine Time</label>
          <div className="schedule-time-picker" role="group" aria-label="Medicine time">
            <label className="schedule-time-field">
              <span>Hour</span>
              <select name="hour" value={formData.hour} onChange={handleChange} required>
                <option value="">Hour</option>
                {Array.from({ length: 12 }, (_, index) => {
                  const hour = String(index + 1).padStart(2, '0');
                  return <option key={hour} value={hour}>{hour}</option>;
                })}
              </select>
            </label>
            <label className="schedule-time-field">
              <span>Minute</span>
              <select name="minute" value={formData.minute} onChange={handleChange} required>
                <option value="">Minute</option>
                {Array.from({ length: 60 }, (_, index) => {
                  const minute = String(index).padStart(2, '0');
                  return <option key={minute} value={minute}>{minute}</option>;
                })}
              </select>
            </label>
            <label className="schedule-time-field">
              <span>AM/PM</span>
              <select name="period" value={formData.period} onChange={handleChange} required>
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </label>
          </div>

          <label>Food Instruction</label>
          <select
            name="foodInstruction"
            value={formData.foodInstruction}
            onChange={handleChange}
          >
            <option value="none">No specific instruction</option>
            <option value="before">Before food</option>
            <option value="after">After food</option>
            <option value="with">With food</option>
          </select>

          <button type="submit" className="save-schedule-btn">
            {editingId ? 'Update Schedule' : 'Save Schedule'}
          </button>
        </form>
      )}

      {loading ? (
        <p>Loading schedules...</p>
      ) : schedules.length === 0 ? (
        <p>No schedules created yet.</p>
      ) : (
        schedules.map((schedule) => (
          <div className="schedule-card" key={schedule._id}>
            <h3>{schedule.medicineId?.name || 'Medicine'}</h3>
            <p>Time: {formatTimeFor12Hour(schedule.time)}</p>
            <p>Days: {schedule.daysOfWeek?.join(', ')}</p>
            <p>Food instruction: {schedule.foodInstruction}</p>

            <button
              className="edit-schedule-btn"
              onClick={() => handleEditSchedule(schedule)}
            >
              Edit
            </button>

            <button
              className="delete-schedule-btn"
              onClick={() => handleDeleteSchedule(schedule._id)}
            >
              Delete
            </button>
          </div>
        ))
      )}
    </div>
  );
}

export default Schedules;
