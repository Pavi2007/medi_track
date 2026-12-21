export const getDateTimeAtTimeZone = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map(({ type, value }) => [type, value])
  );

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
    weekday: values.weekday.toLowerCase(),
  };
};

export const isDoseAvailableAtTime = (
  scheduledDate,
  scheduledTime,
  now,
  timeZone
) => {
  const current = getDateTimeAtTimeZone(now, timeZone);
  if (scheduledDate < current.date) return true;
  if (scheduledDate > current.date) return false;
  return scheduledTime <= current.time;
};

export const getPreviousDateKey = (dateKey) => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
};
