import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import {
  getDateTimeAtTimeZone,
  getPreviousDateKey,
  isDoseAvailableAtTime,
} from '../lib/doseAvailability';
import { formatTimeFor12Hour } from '../lib/scheduleTime';
import './DoseTracking.css';

const STATUS_LABELS = {
  taken: 'Taken',
  skipped: 'Skipped',
  missed: 'Missed',
};

const FOOD_INSTRUCTIONS = {
  before: 'Before food',
  after: 'After food',
  with: 'With food',
  none: 'None',
};

function getDateKey(value) {
  return typeof value === 'string' ? value.slice(0, 10) : '';
}

function getId(value) {
  return typeof value === 'string' ? value : value?._id;
}

function formatDoseDate(value) {
  const dateKey = getDateKey(value);
  const [year, month, day] = dateKey.split('-').map(Number);

  if (!year || !month || !day) {
    return 'Date unavailable';
  }

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function findDoseForSchedule(doses, scheduleId, dateKey) {
  return doses.find(
    (dose) =>
      getId(dose.scheduleId) === scheduleId &&
      getDateKey(dose.scheduledDate) === dateKey
  );
}

function DoseTracking() {
  const [schedules, setSchedules] = useState([]);
  const [doses, setDoses] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [savingScheduleId, setSavingScheduleId] = useState('');
  const [timeZone, setTimeZone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );
  const [isTimeZoneReady, setIsTimeZoneReady] = useState(false);
  const [timeZoneError, setTimeZoneError] = useState('');
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [showHistoricalForm, setShowHistoricalForm] = useState(false);
  const [historicalDose, setHistoricalDose] = useState({
    medicineId: '',
    scheduleId: '',
    scheduledDate: '',
    status: 'taken',
    quantityTaken: '1',
  });
  const [savingHistoricalDose, setSavingHistoricalDose] = useState(false);
  const [deletingDoseId, setDeletingDoseId] = useState('');
  const [clearingHistory, setClearingHistory] = useState(false);

  const loadData = async (showLoading = true) => {
    if (showLoading) {
      setIsLoading(true);
    }
    setError('');

    try {
      const [scheduleResult, doseResult] = await Promise.all([
        apiRequest('GET', '/schedules'),
        apiRequest('GET', '/doses'),
      ]);

      if (scheduleResult.error) {
        throw new Error(scheduleResult.error);
      }
      if (doseResult.error) {
        throw new Error(doseResult.error);
      }
      if (!Array.isArray(scheduleResult.data?.schedules)) {
        throw new Error('The schedules response was invalid.');
      }
      if (!Array.isArray(doseResult.data?.doses)) {
        throw new Error('The dose history response was invalid.');
      }

      setSchedules(scheduleResult.data.schedules);
      setDoses(doseResult.data.doses);
      return true;
    } catch (loadError) {
      setError(loadError.message || 'Unable to load dose tracking data.');
      return false;
    } finally {
      if (showLoading) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    loadData();

    let isCurrent = true;
    const loadTimeZone = async () => {
      const result = await apiRequest('GET', '/notifications/preferences');
      if (!isCurrent) return;

      if (result.error) {
        setTimeZoneError(
          `Unable to verify your notification timezone: ${result.error}`
        );
        return;
      }

      const selectedTimeZone = result.data.preferences?.timeZone;
      if (typeof selectedTimeZone !== 'string' || !selectedTimeZone) {
        setTimeZoneError('Your saved timezone is unavailable.');
        return;
      }

      try {
        new Intl.DateTimeFormat('en-US', { timeZone: selectedTimeZone });
        const currentDate = getDateTimeAtTimeZone(new Date(), selectedTimeZone).date;
        setTimeZone(selectedTimeZone);
        setHistoricalDose((current) => ({
          ...current,
          scheduledDate:
            current.scheduledDate || getPreviousDateKey(currentDate),
        }));
        setIsTimeZoneReady(true);
      } catch {
        setTimeZoneError('Your saved timezone is invalid.');
      }
    };

    loadTimeZone();
    const clockInterval = setInterval(() => setCurrentTime(new Date()), 1000);

    return () => {
      isCurrent = false;
      clearInterval(clockInterval);
    };
  }, []);

  const localDateTime = getDateTimeAtTimeZone(currentTime, timeZone);
  const todayKey = localDateTime.date;
  const todayName = localDateTime.weekday;
  const historicalDateMax = getPreviousDateKey(todayKey);
  const todaysSchedules = schedules
    .filter((schedule) => schedule.daysOfWeek?.includes(todayName))
    .sort((first, second) => first.time.localeCompare(second.time));
  const historicalDoseCount = doses.filter(
    (dose) => getDateKey(dose.scheduledDate) < todayKey
  ).length;
  const historicalMedicines = schedules.reduce((items, schedule) => {
    const medicine =
      typeof schedule.medicineId === 'object' ? schedule.medicineId : null;
    if (medicine?._id && !items.some((item) => item._id === medicine._id)) {
      items.push(medicine);
    }
    return items;
  }, []);
  const historicalSchedules = schedules.filter(
    (schedule) => getId(schedule.medicineId) === historicalDose.medicineId
  );

  const handleDoseAction = async (schedule, status) => {
    const scheduleId = schedule._id;
    const medicineId = getId(schedule.medicineId);

    if (!scheduleId || !medicineId) {
      setError('This schedule is missing its medicine information.');
      return;
    }

    if (!isTimeZoneReady) {
      setError(timeZoneError || 'Your timezone is still being verified.');
      return;
    }

    if (findDoseForSchedule(doses, scheduleId, todayKey)) {
      setError("Today's dose has already been recorded and cannot be changed here.");
      return;
    }

    if (
      !isDoseAvailableAtTime(
        todayKey,
        schedule.time,
        currentTime,
        timeZone
      )
    ) {
      setError(`Available at ${formatTimeFor12Hour(schedule.time)}.`);
      return;
    }

    let quantityTaken = 0;
    if (status === 'taken') {
      quantityTaken = Number(quantities[scheduleId]);
      if (!Number.isInteger(quantityTaken) || quantityTaken < 1) {
        setError('Enter a positive whole-number quantity taken.');
        return;
      }
    }

    const updateBody = { status, quantityTaken };
    const scheduledDate = todayKey;

    setError('');
    setSuccess('');
    setSavingScheduleId(scheduleId);

    try {
      const result = await apiRequest('POST', '/doses', {
        medicineId,
        scheduleId,
        scheduledDate,
        ...updateBody,
      });

      if (result.error) {
        if (result.error.toLowerCase().includes('already exists')) {
          await loadData(false);
          throw new Error(
            "Today's dose was recorded elsewhere. Today's status has been refreshed."
          );
        }
        throw new Error(result.error);
      }

      setQuantities((current) => {
        const next = { ...current };
        delete next[scheduleId];
        return next;
      });
      const refreshed = await loadData(false);
      setSuccess(
        refreshed
          ? 'Dose status updated.'
          : 'Dose updated, but the latest history could not be loaded.'
      );
    } catch (actionError) {
      setError(actionError.message || 'Unable to update this dose.');
    } finally {
      setSavingScheduleId('');
    }
  };

  const handleHistoricalChange = (event) => {
    const { name, value } = event.target;
    setHistoricalDose((current) => {
      if (name === 'status') {
        return {
          ...current,
          status: value,
          quantityTaken:
            value === 'taken'
              ? current.quantityTaken === '0'
                ? '1'
                : current.quantityTaken
              : '0',
        };
      }

      return {
        ...current,
        [name]: value,
        ...(name === 'medicineId' ? { scheduleId: '' } : {}),
      };
    });
  };

  const handleAddHistoricalDose = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!['taken', 'skipped', 'missed'].includes(historicalDose.status)) {
      setError('Choose Taken, Skipped, or Missed for the dose status.');
      return;
    }
    if (!isTimeZoneReady) {
      setError(timeZoneError || 'Your timezone is still being verified.');
      return;
    }
    if (
      !historicalDose.scheduledDate ||
      historicalDose.scheduledDate > historicalDateMax
    ) {
      setError('Choose a date before today for a historical dose.');
      return;
    }

    const selectedSchedule = historicalSchedules.find(
      (schedule) => schedule._id === historicalDose.scheduleId
    );
    if (!selectedSchedule) {
      setError('Choose the medicine schedule for this dose.');
      return;
    }
    if (
      findDoseForSchedule(
        doses,
        historicalDose.scheduleId,
        historicalDose.scheduledDate
      )
    ) {
      setError('A dose record already exists for this schedule and date.');
      return;
    }

    const quantityTaken =
      historicalDose.status === 'taken'
        ? Number(historicalDose.quantityTaken)
        : 0;
    if (
      !Number.isInteger(quantityTaken) ||
      quantityTaken < 0 ||
      (historicalDose.status === 'taken' && quantityTaken < 1)
    ) {
      setError('For Taken, enter a positive whole-number quantity.');
      return;
    }

    setSavingHistoricalDose(true);
    try {
      const result = await apiRequest('POST', '/doses', {
        medicineId: getId(selectedSchedule.medicineId),
        scheduleId: selectedSchedule._id,
        scheduledDate: historicalDose.scheduledDate,
        status: historicalDose.status,
        quantityTaken,
      });

      if (result.error) {
        throw new Error(result.error);
      }

      setHistoricalDose({
        medicineId: '',
        scheduleId: '',
        scheduledDate: getPreviousDateKey(todayKey),
        status: 'taken',
        quantityTaken: '1',
      });
      setShowHistoricalForm(false);
      const refreshed = await loadData(false);
      setSuccess(
        refreshed
          ? 'Historical dose added.'
          : 'Dose added, but the latest history could not be loaded.'
      );
    } catch (actionError) {
      setError(actionError.message || 'Unable to add this historical dose.');
    } finally {
      setSavingHistoricalDose(false);
    }
  };

  const handleDeleteDose = async (dose) => {
    if (!isTimeZoneReady || getDateKey(dose.scheduledDate) >= todayKey) {
      setError("Today's and future dose records cannot be deleted here.");
      return;
    }

    if (
      !window.confirm(
        `Delete the ${formatDoseDate(dose.scheduledDate)} dose record for ${
          dose.medicineId?.name || 'this medicine'
        }?`
      )
    ) {
      return;
    }

    setError('');
    setSuccess('');
    setDeletingDoseId(dose._id);
    try {
      const result = await apiRequest('DELETE', `/doses/${dose._id}`);
      if (result.error) {
        throw new Error(result.error);
      }

      const refreshed = await loadData(false);
      setSuccess(
        refreshed
          ? 'Dose record deleted.'
          : 'Dose deleted, but the latest history could not be loaded.'
      );
    } catch (actionError) {
      setError(actionError.message || 'Unable to delete this dose record.');
    } finally {
      setDeletingDoseId('');
    }
  };

  const handleClearHistory = async () => {
    if (
      !window.confirm(
        "Clear all historical dose records? Today's dose records and your medicine schedules will be kept."
      )
    ) {
      return;
    }

    setError('');
    setSuccess('');
    setClearingHistory(true);
    try {
      const result = await apiRequest('DELETE', '/doses/history');
      if (result.error) {
        throw new Error(result.error);
      }

      const refreshed = await loadData(false);
      setSuccess(
        refreshed
          ? `${result.data.deletedCount ?? 0} historical dose record(s) cleared.`
          : 'Dose history cleared, but the latest data could not be loaded.'
      );
    } catch (actionError) {
      setError(actionError.message || 'Unable to clear dose history.');
    } finally {
      setClearingHistory(false);
    }
  };

  return (
    <section className="dose-tracking-page">
      <header className="dose-page-heading">
        <div>
          <p className="dose-page-eyebrow">MEDICATION MANAGEMENT</p>
          <h1>Dose Tracking</h1>
          <p>Review today's doses and keep a record of what you take.</p>
        </div>
        <time className="dose-today-date" dateTime={todayKey}>
          {formatDoseDate(todayKey)}
        </time>
      </header>

      {error && (
        <p className="dose-error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="dose-success" role="status">
          {success}
        </p>
      )}
      {timeZoneError && (
        <p className="dose-error" role="alert">
          {timeZoneError} Dose actions are unavailable until the timezone can
          be verified.
        </p>
      )}

      {isLoading ? (
        <p className="dose-message">Loading schedules and dose history...</p>
      ) : (
        <>
          <section className="dose-section" aria-labelledby="today-doses-title">
            <div className="dose-section-heading">
              <div>
                <h2 id="today-doses-title">Today's scheduled medicines</h2>
                <p>Record each dose when you take, skip, or miss it.</p>
              </div>
              <span className="dose-count">{todaysSchedules.length}</span>
            </div>

            {todaysSchedules.length === 0 ? (
              error ? null : (
              <p className="dose-message">
                {schedules.length === 0
                  ? 'No medicine schedules are available yet.'
                  : 'No medicines are scheduled for today.'}
              </p>
              )
            ) : (
              <div className="today-dose-list">
                {todaysSchedules.map((schedule) => {
                  const medicine =
                    typeof schedule.medicineId === 'object'
                      ? schedule.medicineId
                      : null;
                  const recordedDose = findDoseForSchedule(
                    doses,
                    schedule._id,
                    todayKey
                  );
                  const isSaving = savingScheduleId === schedule._id;
                  const isAvailable =
                    isTimeZoneReady &&
                    isDoseAvailableAtTime(
                      todayKey,
                      schedule.time,
                      currentTime,
                      timeZone
                    );
                  const actionIsDisabled =
                    isSaving || !isAvailable || Boolean(recordedDose);

                  return (
                    <article className="today-dose-card" key={schedule._id}>
                      <div className="today-dose-details">
                        <div className="medicine-dose-icon" aria-hidden="true">
                          +
                        </div>
                        <div className="medicine-dose-copy">
                          <h3>{medicine?.name || 'Medicine unavailable'}</h3>
                          <p>{medicine?.dosage || 'Dosage not provided'}</p>
                        </div>
                      </div>

                      <dl className="today-dose-meta">
                        <div>
                          <dt>Scheduled time</dt>
                          <dd>{formatTimeFor12Hour(schedule.time)}</dd>
                        </div>
                        <div>
                          <dt>Food instruction</dt>
                          <dd>
                            {FOOD_INSTRUCTIONS[schedule.foodInstruction] ||
                              'Unspecified'}
                          </dd>
                        </div>
                      </dl>

                      <div className="today-dose-actions">
                        {recordedDose ? (
                          <p className="dose-availability-message is-recorded">
                            Today's dose is already recorded and cannot be
                            changed here.
                          </p>
                        ) : !isTimeZoneReady ? (
                          <p className="dose-availability-message">
                            Verifying your timezone…
                          </p>
                        ) : !isAvailable ? (
                          <p className="dose-availability-message">
                            Available at {formatTimeFor12Hour(schedule.time)}
                          </p>
                        ) : null}
                        <div className="dose-status-row">
                          <span className="dose-field-label">Status</span>
                          <span
                            className={`dose-status ${
                              recordedDose?.status || 'pending'
                            }`}
                          >
                            {STATUS_LABELS[recordedDose?.status] || 'Pending'}
                          </span>
                        </div>
                        <label className="dose-quantity-field">
                          Quantity taken (tablets)
                          <input
                            type="number"
                            min="1"
                            step="1"
                            inputMode="numeric"
                            value={quantities[schedule._id] ?? ''}
                            onChange={(event) =>
                              setQuantities((current) => ({
                                ...current,
                                [schedule._id]: event.target.value,
                              }))
                            }
                            disabled={actionIsDisabled}
                          />
                        </label>
                        <div className="dose-action-buttons">
                          <button
                            type="button"
                            className="dose-action-button taken"
                            disabled={actionIsDisabled}
                            onClick={() => handleDoseAction(schedule, 'taken')}
                          >
                            Mark as Taken
                          </button>
                          <button
                            type="button"
                            className="dose-action-button skipped"
                            disabled={actionIsDisabled}
                            onClick={() => handleDoseAction(schedule, 'skipped')}
                          >
                            Mark as Skipped
                          </button>
                          <button
                            type="button"
                            className="dose-action-button missed"
                            disabled={actionIsDisabled}
                            onClick={() => handleDoseAction(schedule, 'missed')}
                          >
                            Mark as Missed
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="dose-section dose-history-section" aria-labelledby="dose-history-title">
            <div className="dose-section-heading">
              <div>
                <h2 id="dose-history-title">Dose history</h2>
                <p>Previously recorded doses, newest first.</p>
              </div>
              <div className="dose-history-controls">
                <span className="dose-count">{doses.length}</span>
                <button
                  type="button"
                  className="dose-history-add-button"
                  disabled={
                    !isTimeZoneReady ||
                    savingHistoricalDose ||
                    clearingHistory ||
                    Boolean(deletingDoseId)
                  }
                  onClick={() => {
                    setShowHistoricalForm((visible) => !visible);
                    setError('');
                    setSuccess('');
                  }}
                >
                  {showHistoricalForm ? 'Cancel' : 'Add historical dose'}
                </button>
                <button
                  type="button"
                  className="dose-history-clear-button"
                  disabled={
                    !isTimeZoneReady ||
                    historicalDoseCount === 0 ||
                    clearingHistory ||
                    savingHistoricalDose ||
                    Boolean(deletingDoseId)
                  }
                  onClick={handleClearHistory}
                >
                  {clearingHistory ? 'Clearing…' : 'Clear history'}
                </button>
              </div>
            </div>

            {showHistoricalForm && (
              <form
                className="historical-dose-form"
                onSubmit={handleAddHistoricalDose}
              >
                <h3>Add a historical dose</h3>
                {historicalMedicines.length === 0 ? (
                  <p className="dose-message">
                    Create a medicine schedule before adding a dose record.
                  </p>
                ) : (
                  <>
                    <label>
                      Medicine
                      <select
                        name="medicineId"
                        value={historicalDose.medicineId}
                        onChange={handleHistoricalChange}
                        required
                      >
                        <option value="">Select a medicine</option>
                        {historicalMedicines.map((medicine) => (
                          <option key={medicine._id} value={medicine._id}>
                            {medicine.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Schedule
                      <select
                        name="scheduleId"
                        value={historicalDose.scheduleId}
                        onChange={handleHistoricalChange}
                        required
                        disabled={!historicalDose.medicineId}
                      >
                        <option value="">Select a schedule</option>
                        {historicalSchedules.map((schedule) => (
                          <option key={schedule._id} value={schedule._id}>
                            {formatTimeFor12Hour(schedule.time)} ·{' '}
                            {schedule.daysOfWeek.join(', ')}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Scheduled date
                      <input
                        type="date"
                        name="scheduledDate"
                        value={historicalDose.scheduledDate}
                        max={historicalDateMax}
                        onChange={handleHistoricalChange}
                        required
                      />
                    </label>
                    <label>
                      Status
                      <select
                        name="status"
                        value={historicalDose.status}
                        onChange={handleHistoricalChange}
                        required
                      >
                        <option value="taken">Taken</option>
                        <option value="skipped">Skipped</option>
                        <option value="missed">Missed</option>
                      </select>
                    </label>
                    <label>
                      Quantity taken (tablets)
                      <input
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        name="quantityTaken"
                        value={
                          historicalDose.status === 'taken'
                            ? historicalDose.quantityTaken
                            : '0'
                        }
                        onChange={handleHistoricalChange}
                        disabled={historicalDose.status !== 'taken'}
                        required={historicalDose.status === 'taken'}
                      />
                    </label>
                    <div className="historical-dose-form-actions">
                      <button
                        type="submit"
                        className="dose-history-add-button"
                        disabled={
                          savingHistoricalDose ||
                          clearingHistory ||
                          !isTimeZoneReady ||
                          Boolean(deletingDoseId)
                        }
                      >
                        {savingHistoricalDose ? 'Saving…' : 'Save dose'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {doses.length === 0 ? (
              error ? null : (
              <p className="dose-message">
                No doses have been recorded yet. Add a historical dose when you
                need to fill in a previous day.
              </p>
              )
            ) : (
              <div className="dose-history-list">
                {doses.map((dose) => (
                  <article className="dose-history-card" key={dose._id}>
                    <div className="dose-history-medicine">
                      <h3>{dose.medicineId?.name || 'Medicine unavailable'}</h3>
                      <p>
                        {formatDoseDate(dose.scheduledDate)}
                        {' · '}
                        {dose.scheduleId?.time
                          ? formatTimeFor12Hour(dose.scheduleId.time)
                          : 'Time unavailable'}
                      </p>
                    </div>
                    <span
                      className={`dose-status ${
                        STATUS_LABELS[dose.status] ? dose.status : 'pending'
                      }`}
                    >
                      {STATUS_LABELS[dose.status] || 'Unknown'}
                    </span>
                    <p className="dose-history-quantity">
                      {dose.quantityTaken} {dose.quantityTaken === 1 ? 'tablet' : 'tablets'}
                    </p>
                    <button
                      type="button"
                      className="dose-history-delete-button"
                      disabled={
                        !isTimeZoneReady ||
                        getDateKey(dose.scheduledDate) >= todayKey ||
                        Boolean(deletingDoseId) ||
                        clearingHistory ||
                        savingHistoricalDose
                      }
                      onClick={() => handleDeleteDose(dose)}
                    >
                      {deletingDoseId === dose._id
                        ? 'Deleting…'
                        : getDateKey(dose.scheduledDate) < todayKey
                          ? 'Delete'
                          : getDateKey(dose.scheduledDate) === todayKey
                            ? "Today's dose locked"
                            : 'Future date locked'}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

export default DoseTracking;
