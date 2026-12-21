
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const {
  recordDose,
  getDoseHistory,
  updateDose,
  deleteDose,
  deleteDoseHistory,
} = require('../controllers/doseController');


// Record medicine dose
router.post('/', authMiddleware, recordDose);

// Get dose history
router.get('/', authMiddleware, getDoseHistory);


// Update a dose
router.put('/:id', authMiddleware, updateDose);

// Delete a dose
router.delete('/history', authMiddleware, deleteDoseHistory);
router.delete('/:id', authMiddleware, deleteDose);


module.exports = router;
