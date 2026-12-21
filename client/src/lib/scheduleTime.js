const TIME_24_HOUR_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const to24HourTime = ({ hour, minute, period }) => {
  const hourNumber = Number(hour);
  const minuteNumber = Number(minute);

  if (
    !Number.isInteger(hourNumber) ||
    hourNumber < 1 ||
    hourNumber > 12 ||
    !Number.isInteger(minuteNumber) ||
    minuteNumber < 0 ||
    minuteNumber > 59 ||
    (period !== 'AM' && period !== 'PM')
  ) {
    throw new RangeError('Select a valid hour, minute, and AM/PM period.');
  }

  const hour24 = (hourNumber % 12) + (period === 'PM' ? 12 : 0);
  return `${String(hour24).padStart(2, '0')}:${String(minuteNumber).padStart(2, '0')}`;
};

export const to12HourTime = (time24) => {
  const match = TIME_24_HOUR_PATTERN.exec(time24);
  if (!match) {
    throw new RangeError('Schedule time must use HH:mm format.');
  }

  const hour24 = Number(match[1]);
  return {
    hour: String(hour24 % 12 || 12).padStart(2, '0'),
    minute: match[2],
    period: hour24 < 12 ? 'AM' : 'PM',
  };
};

export const formatTimeFor12Hour = (time24) => {
  const { hour, minute, period } = to12HourTime(time24);
  return `${hour}:${minute} ${period}`;
};
