
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const {
  createSchedule,
  getSchedules,
  updateSchedule,
  deleteSchedule,
} = require('../controllers/scheduleController');
// Create medicine schedule
router.post('/', authMiddleware, createSchedule);

// Get all schedules
router.get('/', authMiddleware, getSchedules);

// Update schedule
router.put('/:id', authMiddleware, updateSchedule);

// Delete schedule
router.delete('/:id', authMiddleware, deleteSchedule);


module.exports = router;
