const cron = require('node-cron');
const {
  runConditionAlertSweep,
  runScheduleReminderSweep,
} = require('../services/notificationService');

let workerStarted = false;
let workerTasks = [];

const runSafely = (label, task) => async () => {
  try {
    await task();
  } catch (error) {
    console.error(`${label} failed: ${error.message}`);
  }
};

const startNotificationWorker = () => {
  if (workerStarted) return false;

  workerTasks = [
    cron.schedule(
      '* * * * *',
      runSafely('Medicine reminder worker', runScheduleReminderSweep),
      { noOverlap: true }
    ),
    cron.schedule(
      '*/15 * * * *',
      runSafely('Notification alert worker', runConditionAlertSweep),
      { noOverlap: true }
    ),
  ];
  workerStarted = true;
  console.log('Notification worker started');
  return true;
};

const stopNotificationWorker = () => {
  workerTasks.forEach((task) => task.stop());
  workerTasks = [];
  workerStarted = false;
};

module.exports = {
  startNotificationWorker,
  stopNotificationWorker,
};
