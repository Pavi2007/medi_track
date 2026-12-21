import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import './Notifications.css';

const NOTIFICATION_POLL_INTERVAL_MS = 30_000;

const TYPE_DETAILS = {
  medicine_reminder: { icon: '💊', label: 'Medicine reminder' },
  low_stock: { icon: '📦', label: 'Low stock' },
  expiry: { icon: '⏳', label: 'Expiry alert' },
  treatment_end: { icon: '🗓️', label: 'Treatment ending' },
};

const FALLBACK_TIME_ZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Australia/Sydney',
  'Europe/London',
  'Europe/Paris',
  'America/Los_Angeles',
  'America/New_York',
  'UTC',
];

const getTimeZones = () => {
  if (typeof Intl.supportedValuesOf === 'function') {
    return [
      ...new Set([
        'Asia/Kolkata',
        ...Intl.supportedValuesOf('timeZone'),
        'UTC',
      ]),
    ];
  }
  return FALLBACK_TIME_ZONES;
};

const formatCreatedAt = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
};

const isNewDefaultPreference = (preferences) => {
  if (preferences.timeZone !== 'UTC' || !preferences.createdAt || !preferences.updatedAt) {
    return false;
  }

  return new Date(preferences.createdAt).getTime() ===
    new Date(preferences.updatedAt).getTime();
};

function Notifications({ onUnreadCountChange }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState('');
  const [preferences, setPreferences] = useState({ timeZone: 'Asia/Kolkata' });
  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [preferencesMessage, setPreferencesMessage] = useState('');
  const [preferencesError, setPreferencesError] = useState('');
  const [markingNotificationIds, setMarkingNotificationIds] = useState([]);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const timeZones = getTimeZones();
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  useEffect(() => {
    let isCurrent = true;
    let notificationRequestInFlight = false;

    const loadNotifications = async (showLoading = false) => {
      if (notificationRequestInFlight) return;
      notificationRequestInFlight = true;
      if (showLoading) setLoading(true);

      try {
        const result = await apiRequest('GET', '/notifications');
        if (!isCurrent) return;

        if (result.error) {
          setNotificationsError(result.error);
        } else {
          const loadedNotifications = result.data.notifications ?? [];
          setNotifications(loadedNotifications);
          setNotificationsError('');
          onUnreadCountChange?.(result.data.unreadCount ?? loadedNotifications.filter(
            (notification) => !notification.isRead
          ).length);
        }
      } finally {
        notificationRequestInFlight = false;
        if (isCurrent && showLoading) setLoading(false);
      }
    };

    const loadPreferences = async () => {
      setPreferencesLoading(true);
      const result = await apiRequest('GET', '/notifications/preferences');
      if (!isCurrent) return;

      if (result.error) {
        setPreferencesError(result.error);
      } else {
        const loadedPreferences = result.data.preferences ?? {};
        setPreferences({
          ...loadedPreferences,
          timeZone: isNewDefaultPreference(loadedPreferences)
            ? 'Asia/Kolkata'
            : loadedPreferences.timeZone || 'Asia/Kolkata',
        });
      }
      setPreferencesLoading(false);
    };

    loadNotifications(true);
    loadPreferences();
    const refreshInterval = window.setInterval(
      () => loadNotifications(),
      NOTIFICATION_POLL_INTERVAL_MS
    );
    return () => {
      isCurrent = false;
      window.clearInterval(refreshInterval);
    };
  }, [onUnreadCountChange]);

  const markAsRead = async (notification) => {
    const notificationId = notification._id;
    setMarkingNotificationIds((ids) => [...ids, notificationId]);
    const result = await apiRequest(
      'PATCH',
      `/notifications/${notificationId}/read`
    );

    if (result.error) {
      setNotificationsError(result.error);
    } else {
      setNotifications((current) =>
        current.map((item) =>
          item._id === notificationId ? result.data.notification : item
        )
      );
      onUnreadCountChange?.(Math.max(0, unreadCount - 1));
    }

    setMarkingNotificationIds((ids) => ids.filter((id) => id !== notificationId));
  };

  const markAllAsRead = async () => {
    setMarkingAllRead(true);
    const result = await apiRequest('PATCH', '/notifications/read-all');

    if (result.error) {
      setNotificationsError(result.error);
    } else {
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          isRead: true,
          readAt: new Date().toISOString(),
        }))
      );
      onUnreadCountChange?.(0);
    }

    setMarkingAllRead(false);
  };

  const savePreferences = async (event) => {
    event.preventDefault();
    setSavingPreferences(true);
    setPreferencesMessage('');
    setPreferencesError('');

    const result = await apiRequest('PUT', '/notifications/preferences', {
      timeZone: preferences.timeZone,
    });

    if (result.error) {
      setPreferencesError(result.error);
    } else {
      setPreferences(result.data.preferences);
      setPreferencesMessage('Your notification preferences have been saved.');
    }
    setSavingPreferences(false);
  };

  return (
    <section className="notifications-page">
      <header className="notifications-heading">
        <div>
          <p className="notifications-eyebrow">STAY UP TO DATE</p>
          <h1>Notifications</h1>
          <p>Important updates about your medicines and treatment.</p>
        </div>
        <button
          type="button"
          className="notifications-mark-all"
          disabled={unreadCount === 0 || markingAllRead || markingNotificationIds.length > 0}
          onClick={markAllAsRead}
        >
          {markingAllRead ? 'Marking as read…' : 'Mark all as read'}
        </button>
      </header>

      {notificationsError && (
        <div className="notifications-error" role="alert">
          <span>{notificationsError}</span>
          <button type="button" onClick={() => setNotificationsError('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="notifications-content">
        <section className="notifications-list-card" aria-labelledby="inbox-title">
          <div className="notifications-card-heading">
            <div>
              <h2 id="inbox-title">Your inbox</h2>
              <p>
                {unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                  : 'You’re all caught up'}
              </p>
            </div>
            <span className="notifications-inbox-icon" aria-hidden="true">🔔</span>
          </div>

          {loading ? (
            <div className="notifications-state" role="status">
              <span className="notifications-spinner" aria-hidden="true" />
              <p>Loading your notifications…</p>
            </div>
          ) : notificationsError && notifications.length === 0 ? (
            <div className="notifications-state">
              <p>We couldn’t load your notifications. Please try again later.</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="notifications-empty">
              <div className="notifications-empty-icon" aria-hidden="true">✨</div>
              <h3>You’re all caught up</h3>
              <p>New medicine and treatment updates will appear here.</p>
            </div>
          ) : (
            <ul className="notification-items">
              {notifications.map((notification) => {
                const type = TYPE_DETAILS[notification.type] ?? {
                  icon: '🔔',
                  label: 'Update',
                };
                const isMarking = markingNotificationIds.includes(notification._id);

                return (
                  <li
                    className={`notification-item${notification.isRead ? ' is-read' : ' is-unread'}`}
                    key={notification._id}
                  >
                    <span className={`notification-type-icon type-${notification.type}`} aria-hidden="true">
                      {type.icon}
                    </span>
                    <div className="notification-copy">
                      <div className="notification-title-row">
                        <h3>{notification.title}</h3>
                        {!notification.isRead && (
                          <span className="notification-unread-dot" aria-label="Unread" />
                        )}
                      </div>
                      <p>{notification.message}</p>
                      <div className="notification-metadata">
                        <span className={`notification-type-label type-${notification.type}`}>
                          {type.label}
                        </span>
                        <time dateTime={notification.createdAt}>
                          {formatCreatedAt(notification.createdAt)}
                        </time>
                      </div>
                    </div>
                    {!notification.isRead && (
                      <button
                        type="button"
                        className="notification-read-button"
                        disabled={isMarking || markingAllRead || markingNotificationIds.length > 0}
                        onClick={() => markAsRead(notification)}
                      >
                        {isMarking ? 'Saving…' : 'Mark as read'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="notification-preferences-card" aria-labelledby="preferences-title">
          <div className="notifications-card-heading">
            <div>
              <h2 id="preferences-title">Notification preferences</h2>
              <p>Choose the timezone used for your notification schedule.</p>
            </div>
            <span className="notifications-preferences-icon" aria-hidden="true">⚙️</span>
          </div>

          {preferencesLoading ? (
            <p className="preferences-loading" role="status">Loading preferences…</p>
          ) : (
            <form className="notification-preferences-form" onSubmit={savePreferences}>
              <label htmlFor="notification-time-zone">Your timezone</label>
              <select
                id="notification-time-zone"
                value={preferences.timeZone}
                onChange={(event) => {
                  setPreferences((current) => ({ ...current, timeZone: event.target.value }));
                  setPreferencesMessage('');
                  setPreferencesError('');
                }}
              >
                {!timeZones.includes(preferences.timeZone) && (
                  <option value={preferences.timeZone}>{preferences.timeZone}</option>
                )}
                {timeZones.map((timeZone) => (
                  <option key={timeZone} value={timeZone}>{timeZone.replaceAll('_', ' ')}</option>
                ))}
              </select>
              <p className="preferences-help">
                Reminders and alerts will follow the local time in this timezone.
              </p>
              {preferencesError && (
                <p className="preferences-feedback is-error" role="alert">
                  {preferencesError}
                </p>
              )}
              {preferencesMessage && (
                <p className="preferences-feedback is-success" role="status">
                  {preferencesMessage}
                </p>
              )}
              <button type="submit" disabled={savingPreferences || preferencesLoading}>
                {savingPreferences ? 'Saving…' : 'Save preferences'}
              </button>
            </form>
          )}
        </section>
      </div>
    </section>
  );
}

export default Notifications;
