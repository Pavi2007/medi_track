
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');

const {
  addMedicine,
  getMedicines,
  getMedicineById,
  updateMedicine,
  deleteMedicine,
} = require('../controllers/medicineController');

// Add medicine
router.post('/', authMiddleware, addMedicine);

// Get all medicines
router.get('/', authMiddleware, getMedicines);

// Get one medicine by ID
router.get('/:id', authMiddleware, getMedicineById);

// Update medicine
router.put('/:id', authMiddleware, updateMedicine);


// Delete medicine
router.delete('/:id', authMiddleware, deleteMedicine);

module.exports = router;
